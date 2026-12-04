import copy
import io
import json
import re
import tempfile
import unittest
from contextlib import redirect_stdout
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import AsyncMock, patch

from sqlalchemy.exc import SQLAlchemyError

import app.ingestion.reconcile_existing_catalog as reconcile_module
from app.ingestion.reconcile_existing_catalog import (
    ConcurrentUpdateError,
    IncompleteRunError,
    REQUIRED_COLUMNS,
    UPDATE_FIELDS,
    arguments,
    apply_content_changes,
    checkpoint_state,
    fetch_page,
    record_flags,
    reconcile_record,
    run,
    verify_translation_columns,
)


class FakeTMDB:
    def __init__(self, responses):
        self.responses = responses
        self.calls = []

    async def tmdb_get(self, path, params, _client):
        del _client
        language = params["language"]
        self.calls.append((path, language))
        value = self.responses.get(language, {})
        if isinstance(value, Exception):
            raise value
        return value


def movie_record(**overrides):
    return {
        "id": "00000000-0000-0000-0000-000000000123",
        "type": "movie",
        "source": "tmdb",
        "external_id": "123",
        "title": "Titolo attuale",
        "description": "Descrizione attuale",
        "cover_url": "https://image.tmdb.org/t/p/w500/current.jpg",
        "title_language": "unknown",
        "description_language": "unknown",
        "translation_status": "unknown",
        **overrides,
    }


def italian_details(**overrides):
    return {
        "id": 123,
        "title": "Titolo italiano",
        "overview": "Descrizione italiana",
        "poster_path": "/it.jpg",
        **overrides,
    }


def english_details(**overrides):
    return {
        "id": 123,
        "title": "English title",
        "overview": "English description",
        "poster_path": "/en.jpg",
        **overrides,
    }


class FakeResult:
    def __init__(self, rows=(), scalar=None):
        self.rows = list(rows)
        self.scalar = scalar

    def __iter__(self):
        return iter(self.rows)

    def mappings(self):
        return self

    def all(self):
        return self.rows

    def first(self):
        return self.rows[0] if self.rows else None

    def scalar_one_or_none(self):
        return self.scalar


class FakeCatalogDB:
    def __init__(self, records=(), columns=REQUIRED_COLUMNS):
        self.records = [copy.deepcopy(record) for record in records]
        self.columns = set(columns)
        self.queries = []
        self.page_cursors = []
        self.commits = 0
        self.rollbacks = 0
        self.before_update = None
        self.update_error = None

    async def execute(self, statement, params=None):
        query = str(statement)
        self.queries.append(query)
        params = params or {}
        if "information_schema.columns" in query:
            return FakeResult((column,) for column in sorted(self.columns))
        if "ORDER BY id" in query:
            for predicate in ("source='tmdb'", "type IN", "external_id ~"):
                if predicate not in query:
                    raise AssertionError(f"Missing catalog selection filter: {predicate}")
            self.page_cursors.append(params.get("after_id"))
            records = [
                record
                for record in self.records
                if record.get("source") == "tmdb"
                and record.get("type") in ("movie", "series", "tv")
                and re.fullmatch(r"[1-9][0-9]*", str(record.get("external_id", "")))
                and (params.get("after_id") is None or record["id"] > params["after_id"])
            ]
            records.sort(key=lambda record: record["id"])
            return FakeResult(copy.deepcopy(records[: params["page_size"]]))
        if query.startswith("SELECT") and "WHERE id=CAST(:id AS uuid)" in query:
            record = next(
                (
                    candidate
                    for candidate in self.records
                    if candidate["id"] == params["id"]
                    and candidate.get("source") == "tmdb"
                    and candidate.get("type") in ("movie", "series", "tv")
                    and re.fullmatch(
                        r"[1-9][0-9]*", str(candidate.get("external_id", ""))
                    )
                ),
                None,
            )
            return FakeResult([copy.deepcopy(record)] if record else [])
        if query.startswith("UPDATE public.content SET"):
            if self.update_error:
                raise self.update_error
            if self.before_update:
                callback, self.before_update = self.before_update, None
                callback(self, params)
            record = next(
                (candidate for candidate in self.records if candidate["id"] == params["id"]),
                None,
            )
            if not record or record["type"] != params["type"] or record["external_id"] != params["external_id"]:
                return FakeResult(scalar=None)
            expected_fields = (
                "title",
                "description",
                "cover_url",
                "title_language",
                "description_language",
                "translation_status",
            )
            if any(record.get(field) != params[f"original_{field}"] for field in expected_fields):
                return FakeResult(scalar=None)
            for field in reconcile_module.UPDATE_FIELDS:
                if field in params:
                    record[field] = params[field]
            return FakeResult(scalar=record["id"])
        raise AssertionError(f"Unexpected SQL in fake database: {query}")

    async def commit(self):
        self.commits += 1

    async def rollback(self):
        self.rollbacks += 1


class FakeSessionContext:
    def __init__(self, db):
        self.db = db

    async def __aenter__(self):
        return self.db

    async def __aexit__(self, exc_type, exc_value, traceback):
        del exc_type, exc_value, traceback
        return False


class FakeHttpClient:
    def __init__(self, **_kwargs):
        del _kwargs

    async def __aenter__(self):
        return self

    async def __aexit__(self, exc_type, exc_value, traceback):
        del exc_type, exc_value, traceback
        return False


class FakeRunTMDB:
    def __init__(self, responses):
        self.responses = responses
        self.tmdb_request_limit = None

    async def tmdb_get(self, path, params, _client):
        del _client
        external_id = path.rsplit("/", 1)[-1]
        value = self.responses[(external_id, params["language"])]
        if isinstance(value, BaseException):
            raise value
        return value


def catalog_record(number, **overrides):
    record = movie_record(
        id=f"00000000-0000-0000-0000-{number:012d}",
        external_id=str(120 + number),
        title="",
        description="",
        cover_url=None,
        title_language=None,
        description_language=None,
        source="tmdb",
        translation_status="unknown",
    )
    record.update(overrides)
    return record


class ReconcileExistingCatalogTests(unittest.IsolatedAsyncioTestCase):
    def test_dry_run_is_the_default(self):
        self.assertFalse(arguments([]).apply)

    async def reconcile(self, record, responses):
        api = FakeTMDB(responses)
        report = await reconcile_record(
            record,
            api,
            "https://image.tmdb.org/t/p/w500",
            client=object(),
        )
        return api, report

    async def test_italian_title_description_and_poster_are_preferred(self):
        api, report = await self.reconcile(
            movie_record(title="Titolo italiano", description="Descrizione italiana",
                         cover_url="https://image.tmdb.org/t/p/w500/it.jpg",
                         title_language="it-IT", description_language="it-IT",
                         translation_status="not_needed"),
            {"it-IT": italian_details()},
        )
        self.assertEqual(api.calls, [("movie/123", "it-IT")])
        self.assertTrue(report["italian_complete"])
        self.assertEqual(report["resulting_languages"]["title"], "it-IT")
        self.assertFalse(report["would_update"])

    async def test_english_description_fills_only_missing_italian_description(self):
        api, report = await self.reconcile(
            movie_record(description="", description_language=None),
            {
                "it-IT": italian_details(overview=""),
                "en-US": english_details(),
            },
        )
        self.assertEqual([language for _, language in api.calls], ["it-IT", "en-US"])
        self.assertEqual(report["changes"]["title"], "Titolo italiano")
        self.assertEqual(report["changes"]["description"], "English description")
        self.assertEqual(report["resulting_languages"]["description"], "en-US")
        self.assertEqual(report["field_sources"]["description"], "tmdb_english")
        self.assertEqual(report["changes"]["translation_status"], "pending")

    async def test_existing_italian_description_precedes_english_fallback(self):
        record = movie_record(
            title="Titolo italiano",
            description="Descrizione italiana presente",
            title_language="it-IT",
            description_language="it-IT",
        )
        _, report = await self.reconcile(
            record,
            {
                "it-IT": italian_details(overview=""),
                "en-US": english_details(),
            },
        )
        self.assertNotIn("description", report["changes"])
        self.assertEqual(report["resulting_languages"]["description"], "it-IT")
        self.assertEqual(report["field_sources"]["description"], "database_italian")

    async def test_existing_italian_title_precedes_english_fallback(self):
        record = movie_record(
            title="Titolo italiano presente",
            description="Descrizione italiana",
            title_language="it-IT",
            description_language="it-IT",
        )
        _, report = await self.reconcile(
            record,
            {
                "it-IT": italian_details(title=""),
                "en-US": english_details(),
            },
        )
        self.assertNotIn("title", report["changes"])
        self.assertEqual(report["resulting_languages"]["title"], "it-IT")
        self.assertEqual(report["field_sources"]["title"], "database_italian")

    async def test_existing_english_description_can_use_tmdb_english_fallback(self):
        record = movie_record(
            title="Titolo italiano",
            description="English description esistente",
            title_language="it-IT",
            description_language="en-US",
        )
        _, report = await self.reconcile(
            record,
            {
                "it-IT": italian_details(overview=""),
                "en-US": english_details(),
            },
        )
        self.assertEqual(report["changes"]["description"], "English description")
        self.assertEqual(report["resulting_languages"]["description"], "en-US")

    async def test_unknown_existing_description_is_not_replaced_by_english_tmdb(self):
        record = movie_record(
            description="Descrizione non verificata",
            description_language="unknown",
        )
        _, report = await self.reconcile(
            record,
            {
                "it-IT": italian_details(overview=""),
                "en-US": english_details(),
            },
        )
        self.assertNotIn("description", report["changes"])
        self.assertEqual(report["field_sources"]["description"], "database_unknown")
        self.assertEqual(report["resulting_languages"]["description"], "unknown")
        self.assertNotIn("description", report["unreconcilable_fields"])
        self.assertIn("description", report["unknown_language_fields"])
        self.assertNotIn("description_language", report["changes"])
        self.assertEqual(record_flags(report)["english_description"], 0)

    async def test_unknown_existing_title_with_null_language_is_not_replaced_by_english_tmdb(self):
        record = movie_record(title="Titolo non verificato", title_language=None)
        _, report = await self.reconcile(
            record,
            {
                "it-IT": italian_details(title=""),
                "en-US": english_details(),
            },
        )
        self.assertNotIn("title", report["changes"])
        self.assertEqual(report["field_sources"]["title"], "database_unknown")
        self.assertEqual(report["resulting_languages"]["title"], "unknown")
        self.assertNotIn("title", report["unreconcilable_fields"])
        self.assertIn("title", report["unknown_language_fields"])
        self.assertIsNone(report["changes"].get("title_language"))
        self.assertEqual(record_flags(report)["english_title"], 0)

    async def test_english_database_value_is_not_counted_as_tmdb_fallback(self):
        record = movie_record(
            description="English description retained",
            description_language="en-US",
        )
        _, report = await self.reconcile(
            record,
            {
                "it-IT": italian_details(overview=""),
                "en-US": english_details(overview=""),
            },
        )
        self.assertEqual(report["field_sources"]["description"], "database_english")
        self.assertEqual(report["resulting_languages"]["description"], "en-US")
        self.assertFalse(report["english_fallback"])
        self.assertEqual(record_flags(report)["english_description"], 0)

    async def test_new_italian_description_replaces_existing_italian_description(self):
        record = movie_record(
            title="Titolo italiano",
            description="Descrizione italiana precedente",
            title_language="it-IT",
            description_language="it-IT",
        )
        _, report = await self.reconcile(
            record,
            {"it-IT": italian_details(overview="Nuova descrizione italiana")},
        )
        self.assertEqual(report["changes"]["description"], "Nuova descrizione italiana")
        self.assertEqual(report["resulting_languages"]["description"], "it-IT")

    async def test_english_title_is_used_when_italian_title_is_missing(self):
        _, report = await self.reconcile(
            movie_record(title="", title_language=None),
            {
                "it-IT": italian_details(title=" "),
                "en-US": english_details(),
            },
        )
        self.assertEqual(report["changes"]["title"], "English title")
        self.assertEqual(report["resulting_languages"]["title"], "en-US")
        self.assertEqual(report["resulting_languages"]["description"], "it-IT")

    async def test_existing_poster_uses_english_fallback_when_italian_poster_is_missing(self):
        existing_cover = "https://cdn.example/existing-poster.jpg"
        _, report = await self.reconcile(
            movie_record(cover_url=existing_cover),
            {
                "it-IT": italian_details(poster_path=None),
                "en-US": english_details(),
            },
        )
        self.assertEqual(
            report["changes"]["cover_url"],
            "https://image.tmdb.org/t/p/w500/en.jpg",
        )
        self.assertEqual(report["resulting_languages"]["poster"], "en-US")
        self.assertTrue(report["english_fallback"])
        self.assertEqual(report["field_sources"]["cover_url"], "tmdb_english")

    async def test_existing_poster_is_preserved_when_both_tmdb_posters_are_missing(self):
        existing_cover = "https://cdn.example/retained-poster.jpg"
        _, report = await self.reconcile(
            movie_record(cover_url=existing_cover),
            {
                "it-IT": italian_details(poster_path=""),
                "en-US": english_details(poster_path=None),
            },
        )
        self.assertNotIn("cover_url", report["changes"])
        self.assertEqual(report["field_sources"]["cover_url"], "database")
        self.assertEqual(report["resulting_languages"]["poster"], "unknown")
        self.assertNotIn("cover_url", report["unreconcilable_fields"])
        self.assertNotIn("cover_url", report["unknown_language_fields"])

    async def test_missing_database_poster_is_unreconcilable_when_both_tmdb_posters_are_missing(self):
        _, report = await self.reconcile(
            movie_record(cover_url=None),
            {
                "it-IT": italian_details(poster_path=None),
                "en-US": english_details(poster_path=""),
            },
        )
        self.assertIsNone(report["changes"].get("cover_url"))
        self.assertEqual(report["field_sources"]["cover_url"], "unreconcilable")
        self.assertIn("cover_url", report["unreconcilable_fields"])
        self.assertNotIn("cover_url", report["unknown_language_fields"])

    async def test_italian_poster_replaces_existing_database_poster(self):
        existing_cover = "https://cdn.example/existing-poster.jpg"
        _, report = await self.reconcile(
            movie_record(cover_url=existing_cover),
            {"it-IT": italian_details()},
        )
        self.assertEqual(
            report["changes"]["cover_url"],
            "https://image.tmdb.org/t/p/w500/it.jpg",
        )
        self.assertEqual(report["field_sources"]["cover_url"], "tmdb_italian")

    async def test_completed_translation_status_is_preserved_without_language_evidence(self):
        record = movie_record(
            title="Titolo senza lingua verificata",
            description="Descrizione senza lingua verificata",
            title_language=None,
            description_language="unknown",
            translation_status="completed",
        )
        _, report = await self.reconcile(record, {"it-IT": {}, "en-US": {}})
        self.assertEqual(report["changes"], {})
        self.assertEqual(report["resulting_languages"]["title"], "unknown")
        self.assertEqual(report["resulting_languages"]["description"], "unknown")

    async def test_other_meaningful_translation_statuses_are_preserved_without_evidence(self):
        for status in ("not_needed", "pending", "in_progress", "failed"):
            with self.subTest(status=status):
                record = movie_record(
                    title_language=None,
                    description_language=None,
                    translation_status=status,
                )
                _, report = await self.reconcile(record, {"it-IT": {}, "en-US": {}})
                self.assertEqual(report["changes"].get("translation_status", status), status)

    async def test_missing_tmdb_metadata_preserves_complete_database_values(self):
        record = movie_record(
            title_language=None,
            description_language=None,
            translation_status="unknown",
        )
        _, report = await self.reconcile(record, {"it-IT": {}, "en-US": {}})
        self.assertTrue(report["catalog_complete"])
        self.assertFalse(report["unreconcilable"])
        self.assertEqual(report["unreconcilable_fields"], [])
        self.assertFalse(report["would_update"])
        self.assertEqual(report["changes"], {})
        self.assertEqual(report["resulting_languages"]["description"], "unknown")
        self.assertEqual(report["resulting_languages"]["title"], "unknown")

    async def test_empty_fields_are_reported_as_unreconcilable(self):
        record = movie_record(
            title="",
            description="",
            cover_url=None,
            title_language=None,
            description_language=None,
        )
        _, report = await self.reconcile(record, {"it-IT": {"id": 123}, "en-US": {"id": 123}})
        self.assertEqual(
            report["field_sources"],
            {
                "title": "unreconcilable",
                "description": "unreconcilable",
                "cover_url": "unreconcilable",
            },
        )
        self.assertEqual(
            report["unreconcilable_fields"],
            ["title", "description", "cover_url"],
        )
        self.assertEqual(report["unknown_language_fields"], [])
        self.assertFalse(report["catalog_complete"])
        self.assertTrue(report["unreconcilable"])

    async def test_all_required_fields_can_be_complete_in_italian(self):
        record = movie_record(title="", description="", cover_url=None)
        _, report = await self.reconcile(
            record,
            {"it-IT": italian_details()},
        )
        self.assertTrue(report["catalog_complete"])
        self.assertTrue(report["italian_complete"])
        self.assertFalse(report["english_fallback"])
        self.assertEqual(report["unreconcilable_fields"], [])
        self.assertEqual(record_flags(report)["catalog_complete"], 1)

    async def test_title_and_description_without_poster_are_incomplete(self):
        record = movie_record(title="", description="", cover_url=None)
        _, report = await self.reconcile(
            record,
            {
                "it-IT": italian_details(poster_path=None),
                "en-US": english_details(poster_path=""),
            },
        )
        self.assertFalse(report["catalog_complete"])
        self.assertEqual(report["unreconcilable_fields"], ["cover_url"])
        self.assertTrue(report["unreconcilable"])

    async def test_poster_without_title_is_incomplete(self):
        record = movie_record(title="", description="", cover_url=None)
        _, report = await self.reconcile(
            record,
            {
                "it-IT": italian_details(title=""),
                "en-US": english_details(title=""),
            },
        )
        self.assertTrue(report["resulting_languages"]["poster"] == "it-IT")
        self.assertFalse(report["catalog_complete"])
        self.assertEqual(report["unreconcilable_fields"], ["title"])

    async def test_poster_without_description_is_incomplete(self):
        record = movie_record(title="", description="", cover_url=None)
        _, report = await self.reconcile(
            record,
            {
                "it-IT": italian_details(overview="", poster_path=None),
                "en-US": english_details(overview="", poster_path="/en.jpg"),
            },
        )
        self.assertEqual(report["resulting_languages"]["poster"], "en-US")
        self.assertFalse(report["catalog_complete"])
        self.assertEqual(report["unreconcilable_fields"], ["description"])

    async def test_all_fields_can_be_complete_with_mixed_languages(self):
        record = movie_record(title="", description="", cover_url=None)
        _, report = await self.reconcile(
            record,
            {
                "it-IT": italian_details(poster_path=None),
                "en-US": english_details(poster_path="/en.jpg"),
            },
        )
        self.assertTrue(report["catalog_complete"])
        self.assertTrue(report["italian_complete"])
        self.assertTrue(report["english_fallback"])
        self.assertEqual(report["resulting_languages"]["title"], "it-IT")
        self.assertEqual(report["resulting_languages"]["description"], "it-IT")
        self.assertEqual(report["resulting_languages"]["poster"], "en-US")
        self.assertEqual(record_flags(report)["catalog_complete"], 1)

    async def test_existing_database_values_complete_missing_tmdb_fields(self):
        record = movie_record(
            title="",
            description="Descrizione mantenuta senza lingua verificata",
            cover_url="https://cdn.example/existing-poster.jpg",
            title_language=None,
            description_language="unknown",
        )
        _, report = await self.reconcile(
            record,
            {
                "it-IT": italian_details(overview="", poster_path=None),
                "en-US": english_details(overview="", poster_path=""),
            },
        )
        self.assertTrue(report["catalog_complete"])
        self.assertFalse(report["unreconcilable"])
        self.assertEqual(report["unreconcilable_fields"], [])
        self.assertEqual(report["field_sources"]["description"], "database_unknown")
        self.assertEqual(report["field_sources"]["cover_url"], "database")
        self.assertEqual(report["resulting_languages"]["description"], "unknown")

    async def test_unknown_existing_language_is_not_guessed(self):
        record = movie_record(title_language=None, description_language=None)
        _, report = await self.reconcile(record, {"it-IT": {}, "en-US": {}})
        self.assertEqual(report["current_languages"]["title"], "unknown")
        self.assertEqual(report["resulting_languages"]["title"], "unknown")
        self.assertEqual(report["changes"], {})

    async def test_existing_italian_values_are_unchanged_and_skip_english_request(self):
        record = movie_record(
            title="Titolo italiano",
            description="Descrizione italiana",
            cover_url="https://image.tmdb.org/t/p/w500/it.jpg",
            title_language="it-IT",
            description_language="it-IT",
            translation_status="not_needed",
        )
        api, report = await self.reconcile(record, {"it-IT": italian_details()})
        self.assertEqual(len(api.calls), 1)
        self.assertEqual(report["changes"], {})
        self.assertFalse(report["would_update"])

    async def test_italian_values_replace_existing_english_values(self):
        record = movie_record(
            title="English title",
            description="English description",
            cover_url="https://image.tmdb.org/t/p/w500/en.jpg",
            title_language="en-US",
            description_language="en-US",
            translation_status="pending",
        )
        _, report = await self.reconcile(record, {"it-IT": italian_details()})
        self.assertEqual(report["changes"]["title"], "Titolo italiano")
        self.assertEqual(report["changes"]["description"], "Descrizione italiana")
        self.assertEqual(report["changes"]["cover_url"], "https://image.tmdb.org/t/p/w500/it.jpg")
        self.assertEqual(report["changes"]["translation_status"], "not_needed")

    async def test_temporary_italian_tmdb_error_is_reported_and_english_is_used(self):
        api, report = await self.reconcile(
            movie_record(title="", description="", title_language=None, description_language=None),
            {
                "it-IT": RuntimeError("TMDB unavailable HTTP 503"),
                "en-US": english_details(),
            },
        )
        self.assertEqual([language for _, language in api.calls], ["it-IT", "en-US"])
        self.assertEqual(len(report["tmdb_errors"]), 1)
        self.assertEqual(report["changes"]["title"], "English title")
        self.assertEqual(report["resulting_languages"]["title"], "en-US")

    async def test_tmdb_identity_mismatch_is_not_used_as_metadata(self):
        api, report = await self.reconcile(
            movie_record(title="", description="", title_language=None, description_language=None),
            {
                "it-IT": {**italian_details(), "id": 999},
                "en-US": english_details(id=123),
            },
        )
        self.assertEqual([language for _, language in api.calls], ["it-IT", "en-US"])
        self.assertEqual(report["tmdb_errors"][0]["message"], "TMDB identity mismatch")
        self.assertEqual(report["changes"]["title"], "English title")

    async def test_both_tmdb_locales_404_skip_without_changing_existing_fields(self):
        record = movie_record(
            title_language="it-IT",
            description_language="unknown",
            translation_status="completed",
        )
        original = copy.deepcopy(record)
        api, report = await self.reconcile(
            record,
            {
                "it-IT": RuntimeError("TMDB HTTP 404"),
                "en-US": RuntimeError("TMDB HTTP 404"),
            },
        )
        self.assertEqual(
            api.calls,
            [("movie/123", "it-IT"), ("movie/123", "en-US")],
        )
        self.assertTrue(report["skipped_tmdb_not_found"])
        self.assertEqual(report["skip_reason"], "skipped_tmdb_not_found")
        self.assertEqual(report["tmdb_not_found_languages"], ["en-US", "it-IT"])
        self.assertEqual(report["changes"], {})
        self.assertFalse(report["would_update"])
        self.assertEqual(report["operations"], ["skipped_tmdb_not_found"])
        self.assertEqual(report["tmdb_errors"], [])
        self.assertEqual(report["resulting_languages"]["title"], "it-IT")
        self.assertEqual(report["resulting_languages"]["description"], "unknown")
        self.assertEqual(record, original)
        self.assertEqual(record_flags(report)["skipped_tmdb_not_found"], 1)

    async def test_http_401_in_both_locales_remains_a_tmdb_error(self):
        _, report = await self.reconcile(
            movie_record(title="", description="", title_language=None, description_language=None),
            {
                "it-IT": RuntimeError("TMDB HTTP 401"),
                "en-US": RuntimeError("TMDB HTTP 401"),
            },
        )
        self.assertFalse(report["skipped_tmdb_not_found"])
        self.assertEqual(len(report["tmdb_errors"]), 2)
        self.assertEqual(record_flags(report)["records_with_errors"], 1)

    async def test_series_uses_tmdb_tv_endpoint_and_name_field(self):
        record = movie_record(type="series", external_id="456")
        api, report = await self.reconcile(
            record,
            {
                "it-IT": {
                    "id": 456,
                    "name": "Serie italiana",
                    "overview": "Descrizione della serie",
                    "poster_path": "/serie.jpg",
                }
            },
        )
        self.assertEqual(api.calls, [("tv/456", "it-IT")])
        self.assertEqual(report["changes"]["title"], "Serie italiana")

    async def test_second_run_is_idempotent(self):
        record = movie_record()
        details = {"it-IT": italian_details()}
        _, first = await self.reconcile(record, details)
        updated_record = {**record, **first["changes"]}
        _, second = await self.reconcile(updated_record, details)
        self.assertTrue(first["would_update"])
        self.assertFalse(second["would_update"])
        self.assertEqual(second["changes"], {})

    async def test_database_update_targets_only_allowed_content_columns(self):
        class FakeResult:
            def scalar_one_or_none(self):
                return "00000000-0000-0000-0000-000000000123"

        class FakeSession:
            def __init__(self):
                self.statement = None
                self.params = None
                self.committed = False

            async def execute(self, statement, params):
                self.statement = str(statement)
                self.params = params
                return FakeResult()

            async def commit(self):
                self.committed = True

        db = FakeSession()
        await apply_content_changes(
            db,
            movie_record(),
            {
                "title": "Nuovo titolo",
                "description": "Nuova descrizione",
                "cover_url": "https://image.tmdb.org/t/p/w500/new.jpg",
                "title_language": "it-IT",
                "description_language": "en-US",
                "translation_status": "pending",
            },
        )
        self.assertIn("UPDATE public.content SET title=:title", db.statement)
        assignments = db.statement.split(" SET ", 1)[1].split(" WHERE ", 1)[0]
        self.assertEqual(
            {assignment.split("=", 1)[0].strip() for assignment in assignments.split(",")},
            set(UPDATE_FIELDS),
        )
        self.assertNotIn("translated_at", db.statement)
        self.assertNotIn("swipes", db.statement)
        self.assertIn("source='tmdb'", db.statement)
        self.assertNotIn("source", db.params)
        self.assertTrue(db.committed)


class ReconcileRunTests(unittest.IsolatedAsyncioTestCase):
    async def invoke(self, db, api, args, saved_checkpoints=None):
        output = io.StringIO()
        factory = lambda: FakeSessionContext(db)
        patchers = [
            patch.object(reconcile_module, "SessionLocal", factory),
            patch.object(reconcile_module, "ExternalApiClient", return_value=api),
            patch.object(reconcile_module, "get_settings", return_value=SimpleNamespace(
                tmdb_image_base_url="https://image.tmdb.org/t/p/w500"
            )),
            patch.object(reconcile_module.httpx, "AsyncClient", FakeHttpClient),
            patch.object(reconcile_module, "dispose_engine", new_callable=AsyncMock),
        ]
        if saved_checkpoints is not None:
            save_checkpoint = reconcile_module.save_checkpoint

            def save_checkpoint_spy(path, state):
                save_checkpoint(path, state)
                saved_checkpoints.append(copy.deepcopy(state))

            patchers.append(patch.object(reconcile_module, "save_checkpoint", save_checkpoint_spy))
        with patchers[0], patchers[1], patchers[2], patchers[3], patchers[4]:
            if len(patchers) == 6:
                with patchers[5], redirect_stdout(output):
                    return await self._capture_run(args, output)
            with redirect_stdout(output):
                return await self._capture_run(args, output)

    async def _capture_run(self, args, output):
        try:
            stats = await run(args)
            return stats, output.getvalue(), None
        except Exception as error:
            return None, output.getvalue(), error

    def api_for(self, records, italian=None, english=None):
        responses = {}
        for record in records:
            external_id = record["external_id"]
            tmdb_id = int(external_id)
            responses[(external_id, "it-IT")] = {
                **italian_details(id=tmdb_id),
                **(italian or {}),
            }
            responses[(external_id, "en-US")] = {
                **english_details(id=tmdb_id),
                **(english or {}),
            }
        return FakeRunTMDB(responses)

    async def test_required_column_preflight_accepts_complete_and_rejects_missing(self):
        await verify_translation_columns(FakeCatalogDB(columns=REQUIRED_COLUMNS))
        missing_column_db = FakeCatalogDB(columns=REQUIRED_COLUMNS[:-1])
        with self.assertRaisesRegex(RuntimeError, "translation_status"):
            await verify_translation_columns(missing_column_db)
        self.assertNotIn("translated_at", missing_column_db.queries[0])
        self.assertNotIn("translated_at", REQUIRED_COLUMNS)

    async def test_checkpoint_rejects_previous_schema_version(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            checkpoint = Path(temp_dir) / "old.json"
            checkpoint.write_text(
                json.dumps({"version": 1, "stats": {}, "failed": {}, "after_id": None}),
                encoding="utf-8",
            )
            with self.assertRaisesRegex(RuntimeError, "Invalid reconciliation checkpoint"):
                checkpoint_state(checkpoint, resume=True)

    async def test_checkpoint_v3_is_compatible_and_latest_valid_snapshot_wins(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            checkpoint = Path(temp_dir) / "checkpoint.json"
            legacy = {
                "version": reconcile_module.CHECKPOINT_VERSION,
                "after_id": None,
                "failed": {},
                "stats": reconcile_module.empty_stats(),
                "complete": False,
            }
            checkpoint.write_text(json.dumps(legacy), encoding="utf-8")
            legacy_contents = checkpoint.read_text(encoding="utf-8")

            state = checkpoint_state(checkpoint, resume=True)
            first_id = "00000000-0000-0000-0000-000000000001"
            state["after_id"] = first_id
            reconcile_module.save_checkpoint(checkpoint, state)
            second_id = "00000000-0000-0000-0000-000000000002"
            state["after_id"] = second_id
            reconcile_module.save_checkpoint(checkpoint, state)

            versions_dir = checkpoint.with_name(checkpoint.name + ".versions")
            corrupt_latest = versions_dir / (
                "checkpoint-00000000000000000003-corrupt.json"
            )
            corrupt_latest.write_text('{"version":', encoding="utf-8")

            restored = checkpoint_state(checkpoint, resume=True)
            self.assertEqual(restored["after_id"], second_id)
            self.assertEqual(restored["checkpoint_generation"], 2)
            self.assertEqual(checkpoint.read_text(encoding="utf-8"), legacy_contents)
            self.assertFalse(checkpoint.with_suffix(checkpoint.suffix + ".tmp").exists())

    async def test_fetch_page_paginates_and_filters_source_type_and_external_id(self):
        records = [
            catalog_record(1),
            catalog_record(2, external_id="122"),
            catalog_record(3, source="other"),
            catalog_record(4, type="book"),
            catalog_record(5, external_id="12x"),
            catalog_record(6, external_id="0126"),
        ]
        db = FakeCatalogDB(records)
        first = await fetch_page(db, None, 1)
        second = await fetch_page(db, first[0]["id"], 1)
        third = await fetch_page(db, second[0]["id"], 1)
        self.assertEqual([row["external_id"] for row in first + second], ["121", "122"])
        self.assertEqual(third, [])
        self.assertEqual(db.page_cursors, [None, first[0]["id"], second[0]["id"]])

    async def test_dry_run_filters_invalid_records_and_reports_pagination(self):
        records = [
            catalog_record(1),
            catalog_record(2, external_id="122"),
            catalog_record(3, source="other"),
            catalog_record(4, type="book"),
            catalog_record(5, external_id="12x"),
        ]
        db = FakeCatalogDB(records)
        api = self.api_for(records[:2])
        _, output, error = await self.invoke(db, api, arguments(["--page-size", "1"]))
        self.assertIsNone(error)
        entries = [json.loads(line) for line in output.splitlines()]
        record_entries = [entry for entry in entries if entry["event"] == "record"]
        summary = entries[-1]
        self.assertEqual([entry["external_id"] for entry in record_entries], ["121", "122"])
        self.assertEqual(summary["total_analyzed"], 2)
        self.assertTrue(summary["complete"])
        self.assertEqual(db.commits, 0)
        self.assertFalse(any(query.startswith("UPDATE") for query in db.queries))

    async def test_both_locale_404_is_reported_as_skipped_and_run_completes(self):
        record = catalog_record(
            1,
            title="Titolo non verificato",
            description="Descrizione non verificata",
            cover_url="https://cdn.example/current.jpg",
            title_language=None,
            description_language="unknown",
            translation_status="completed",
        )
        db = FakeCatalogDB([record])
        api = self.api_for([record])
        api.responses[(record["external_id"], "it-IT")] = RuntimeError("TMDB HTTP 404")
        api.responses[(record["external_id"], "en-US")] = RuntimeError("TMDB HTTP 404")

        _, output, error = await self.invoke(db, api, arguments([]))

        self.assertIsNone(error)
        entries = [json.loads(line) for line in output.splitlines()]
        record_entry = next(entry for entry in entries if entry["event"] == "record")
        summary = entries[-1]
        self.assertEqual(record_entry["skip_reason"], "skipped_tmdb_not_found")
        self.assertTrue(record_entry["skipped_tmdb_not_found"])
        self.assertEqual(record_entry["current_languages"]["title"], "unknown")
        self.assertEqual(record_entry["current_languages"]["description"], "unknown")
        self.assertTrue(summary["complete"])
        self.assertEqual(summary["unresolved_records"], 0)
        self.assertEqual(summary["skipped_tmdb_not_found"], 1)
        self.assertEqual(summary["records_with_errors"], 0)
        self.assertEqual(summary["records_with_tmdb_errors"], 0)
        self.assertEqual(db.records, [record])
        self.assertEqual(db.commits, 0)
        self.assertFalse(any(query.startswith("UPDATE") for query in db.queries))

    async def test_update_uses_optimistic_guard_for_all_read_fields(self):
        record = movie_record()
        db = FakeCatalogDB([record])

        def concurrent_edit(current_db, params):
            del params
            current_db.records[0].update(description="Edited by another process")

        db.before_update = concurrent_edit
        with self.assertRaises(ConcurrentUpdateError):
            await apply_content_changes(db, record, {"title": "TMDB title"})
        update_query = next(query for query in db.queries if query.startswith("UPDATE"))
        for field in (
            "title",
            "description",
            "cover_url",
            "title_language",
            "description_language",
            "translation_status",
        ):
            self.assertIn(f"{field} IS NOT DISTINCT FROM :original_{field}", update_query)
        self.assertEqual(db.records[0]["description"], "Edited by another process")
        self.assertEqual(db.commits, 0)
        self.assertEqual(db.rollbacks, 0)

    async def test_concurrent_conflict_is_reported_and_left_for_resume(self):
        record = catalog_record(1)
        db = FakeCatalogDB([record])

        def concurrent_edit(current_db, params):
            del params
            current_db.records[0].update(description="Concurrent edit")

        db.before_update = concurrent_edit
        with tempfile.TemporaryDirectory() as temp_dir:
            checkpoint = Path(temp_dir) / "checkpoint.json"
            args = arguments(["--apply", "--checkpoint", str(checkpoint)])
            _, output, error = await self.invoke(db, self.api_for([record]), args)
            self.assertIsInstance(error, IncompleteRunError)
            entries = [json.loads(line) for line in output.splitlines()]
            record_entry = next(entry for entry in entries if entry["event"] == "record")
            summary = entries[-1]
            self.assertEqual(record_entry["errors"][0]["code"], "concurrent_update")
            self.assertFalse(summary["complete"])
            self.assertEqual(db.records[0]["description"], "Concurrent edit")
            self.assertEqual(db.commits, 0)
            self.assertEqual(db.rollbacks, 1)
            state = checkpoint_state(checkpoint, resume=True)
            self.assertIn(record["id"], state["failed"])
            self.assertFalse(state["complete"])

            _, resume_output, resume_error = await self.invoke(
                db,
                self.api_for([record]),
                arguments(["--apply", "--resume", "--checkpoint", str(checkpoint)]),
            )
            self.assertIsNone(resume_error)
            resume_entries = [json.loads(line) for line in resume_output.splitlines()]
            resume_summary = resume_entries[-1]
            self.assertTrue(resume_summary["complete"])
            self.assertEqual(resume_summary["total_analyzed"], 1)
            self.assertEqual(resume_summary["records_with_errors"], 0)
            self.assertEqual(resume_summary["updated"], 1)
            self.assertEqual(checkpoint_state(checkpoint, resume=True)["failed"], {})

    async def test_database_error_is_retryable_and_statistics_are_reconciled(self):
        record = catalog_record(1)
        db = FakeCatalogDB([record])
        db.update_error = SQLAlchemyError("simulated database failure")
        with tempfile.TemporaryDirectory() as temp_dir:
            checkpoint = Path(temp_dir) / "checkpoint.json"
            _, output, error = await self.invoke(
                db,
                self.api_for([record]),
                arguments(["--apply", "--checkpoint", str(checkpoint)]),
            )
            self.assertIsInstance(error, IncompleteRunError)
            report = [json.loads(line) for line in output.splitlines()][0]
            self.assertEqual(report["errors"][0]["phase"], "database")
            self.assertEqual(db.rollbacks, 1)

            db.update_error = None
            _, retry_output, retry_error = await self.invoke(
                db,
                self.api_for([record]),
                arguments(["--apply", "--resume", "--checkpoint", str(checkpoint)]),
            )
            self.assertIsNone(retry_error)
            summary = [json.loads(line) for line in retry_output.splitlines()][-1]
            self.assertEqual(summary["total_analyzed"], 1)
            self.assertEqual(summary["records_with_errors"], 0)
            self.assertEqual(summary["updated"], 1)

    async def test_checkpoint_permission_error_after_commit_resumes_from_pending_snapshot(self):
        record = catalog_record(1)
        db = FakeCatalogDB([record])
        real_path_open = Path.open
        denied_paths = []

        with tempfile.TemporaryDirectory() as temp_dir:
            checkpoint = Path(temp_dir) / "checkpoint.json"
            versions_dir = checkpoint.with_name(checkpoint.name + ".versions")

            def deny_final_snapshot(path, *args, **kwargs):
                if (
                    path.parent == versions_dir
                    and path.name.startswith("checkpoint-00000000000000000003-")
                    and not denied_paths
                ):
                    denied_paths.append(path)
                    raise PermissionError(5, "simulated Windows access denied")
                return real_path_open(path, *args, **kwargs)

            with patch.object(Path, "open", new=deny_final_snapshot):
                _, first_output, first_error = await self.invoke(
                    db,
                    self.api_for([record]),
                    arguments(["--apply", "--checkpoint", str(checkpoint)]),
                )

            self.assertIsInstance(first_error, PermissionError)
            self.assertEqual(len(denied_paths), 1)
            first_entries = [json.loads(line) for line in first_output.splitlines()]
            self.assertEqual(first_entries[0]["event"], "record")
            self.assertTrue(first_entries[0]["updated"])
            self.assertEqual(db.commits, 1)
            self.assertEqual(
                sum(query.startswith("UPDATE public.content SET") for query in db.queries),
                1,
            )
            pending_state = checkpoint_state(checkpoint, resume=True)
            self.assertEqual(pending_state["checkpoint_generation"], 2)
            self.assertEqual(pending_state["pending_record"]["id"], record["id"])

            _, resume_output, resume_error = await self.invoke(
                db,
                self.api_for([record]),
                arguments(["--apply", "--resume", "--checkpoint", str(checkpoint)]),
            )

            self.assertIsNone(resume_error)
            resume_entries = [json.loads(line) for line in resume_output.splitlines()]
            self.assertEqual(resume_entries[-1]["event"], "summary")
            self.assertTrue(resume_entries[-1]["complete"])
            self.assertEqual(resume_entries[-1]["total_analyzed"], 1)
            self.assertEqual(resume_entries[-1]["updated"], 1)
            self.assertEqual(db.commits, 1)
            self.assertEqual(
                sum(query.startswith("UPDATE public.content SET") for query in db.queries),
                1,
            )
            final_state = checkpoint_state(checkpoint, resume=True)
            self.assertIsNone(final_state["pending_record"])

    async def test_report_error_after_commit_resumes_without_losing_update_statistics(self):
        record = catalog_record(1)
        db = FakeCatalogDB([record])

        with tempfile.TemporaryDirectory() as temp_dir:
            checkpoint = Path(temp_dir) / "checkpoint.json"
            with patch.object(
                reconcile_module,
                "emit_report",
                side_effect=OSError("simulated report write failure"),
            ):
                _, _, first_error = await self.invoke(
                    db,
                    self.api_for([record]),
                    arguments(["--apply", "--checkpoint", str(checkpoint)]),
                )

            self.assertIsInstance(first_error, OSError)
            self.assertEqual(db.commits, 1)
            pending_state = checkpoint_state(checkpoint, resume=True)
            self.assertIsNotNone(pending_state["pending_record"])

            _, output, resume_error = await self.invoke(
                db,
                self.api_for([record]),
                arguments(["--apply", "--resume", "--checkpoint", str(checkpoint)]),
            )

            self.assertIsNone(resume_error)
            entries = [json.loads(line) for line in output.splitlines()]
            self.assertTrue(entries[-1]["complete"])
            self.assertEqual(entries[-1]["total_analyzed"], 1)
            self.assertEqual(entries[-1]["updated"], 1)
            self.assertEqual(db.commits, 1)
            self.assertEqual(
                sum(query.startswith("UPDATE public.content SET") for query in db.queries),
                1,
            )

    async def test_failed_tmdb_retry_updates_counts_without_double_counting(self):
        record = catalog_record(1)
        db = FakeCatalogDB([record])
        bad_responses = self.api_for([record])
        bad_responses.responses[(record["external_id"], "it-IT")] = RuntimeError("temporary")
        with tempfile.TemporaryDirectory() as temp_dir:
            checkpoint = Path(temp_dir) / "checkpoint.json"
            _, output, error = await self.invoke(
                db,
                bad_responses,
                arguments(["--apply", "--checkpoint", str(checkpoint)]),
            )
            self.assertIsInstance(error, IncompleteRunError)
            first_summary = [json.loads(line) for line in output.splitlines()][-1]
            self.assertEqual(first_summary["english_fallback"], 1)
            self.assertEqual(first_summary["updated"], 1)

            _, retry_output, retry_error = await self.invoke(
                db,
                self.api_for([record]),
                arguments(["--apply", "--resume", "--checkpoint", str(checkpoint)]),
            )
            self.assertIsNone(retry_error)
            retry_summary = [json.loads(line) for line in retry_output.splitlines()][-1]
            self.assertEqual(retry_summary["total_analyzed"], 1)
            self.assertEqual(retry_summary["english_fallback"], 0)
            self.assertEqual(retry_summary["records_with_errors"], 0)
            self.assertEqual(retry_summary["updated"], 1)

    async def test_interruption_resumes_after_last_checkpointed_record(self):
        records = [catalog_record(1), catalog_record(2)]
        db = FakeCatalogDB(records)
        interrupted_api = self.api_for(records)
        interrupted_api.responses[(records[1]["external_id"], "it-IT")] = AssertionError(
            "simulated process interruption"
        )
        with tempfile.TemporaryDirectory() as temp_dir:
            checkpoint = Path(temp_dir) / "checkpoint.json"
            saved = []
            _, _, error = await self.invoke(
                db,
                interrupted_api,
                arguments(["--apply", "--page-size", "1", "--checkpoint", str(checkpoint)]),
                saved,
            )
            self.assertIsInstance(error, AssertionError)
            self.assertEqual(len(saved), 3)
            self.assertEqual(saved[-1]["after_id"], records[0]["id"])
            self.assertEqual(saved[-1]["stats"]["total_analyzed"], 1)
            self.assertIsNone(saved[-1]["pending_record"])

            _, output, resume_error = await self.invoke(
                db,
                self.api_for(records),
                arguments([
                    "--apply",
                    "--resume",
                    "--page-size",
                    "1",
                    "--checkpoint",
                    str(checkpoint),
                ]),
            )
            self.assertIsNone(resume_error)
            entries = [json.loads(line) for line in output.splitlines()]
            self.assertEqual(
                [entry["external_id"] for entry in entries if entry["event"] == "record"],
                [records[1]["external_id"]],
            )
            self.assertEqual(entries[-1]["total_analyzed"], 2)
            self.assertEqual(entries[-1]["updated"], 2)

    async def test_checkpoint_is_saved_after_each_record(self):
        records = [catalog_record(1), catalog_record(2)]
        db = FakeCatalogDB(records)
        with tempfile.TemporaryDirectory() as temp_dir:
            checkpoint = Path(temp_dir) / "checkpoint.json"
            saved = []
            _, _, error = await self.invoke(
                db,
                self.api_for(records),
                arguments(["--apply", "--page-size", "1", "--checkpoint", str(checkpoint)]),
                saved,
            )
            self.assertIsNone(error)
            per_record_saves = [
                state
                for state in saved
                if state["stats"]["total_analyzed"] in (1, 2)
                and state["pending_record"] is None
            ]
            self.assertEqual(
                [(state["after_id"], state["stats"]["total_analyzed"]) for state in per_record_saves[:2]],
                [(records[0]["id"], 1), (records[1]["id"], 2)],
            )
