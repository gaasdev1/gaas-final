import copy
import io
import json
import re
import unittest
from contextlib import redirect_stdout
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import AsyncMock, patch

import httpx

import app.ingestion.reconcile_series_descriptions as reconcile_module
from app.ingestion.reconcile_series_descriptions import (
    TARGET_RECORDS,
    UPDATE_FIELDS,
    arguments,
    process_target,
    run,
)
from app.services.external_clients import TMDBHTTPError


def series_record(**overrides):
    return {
        "id": TARGET_RECORDS[0][0],
        "external_id": TARGET_RECORDS[0][1],
        "type": "series",
        "source": "tmdb",
        "description": None,
        "description_language": None,
        "translation_status": "unknown",
        **overrides,
    }


class FakeResult:
    def __init__(self, record=None, returned_id=None):
        self.record = record
        self.returned_id = returned_id

    def mappings(self):
        return self

    def first(self):
        return copy.deepcopy(self.record) if self.record else None

    def scalar_one_or_none(self):
        return self.returned_id


class FakeDB:
    def __init__(self, record=None, records=None):
        self.records = copy.deepcopy(records if records is not None else ([record] if record else []))
        self.record = self.records[0] if self.records else None
        self.queries = []
        self.commits = 0
        self.rollbacks = 0
        self.before_update = None
        self.transaction_open = False

    async def __aenter__(self):
        return self

    async def __aexit__(self, exc_type, exc_value, traceback):
        del exc_type, exc_value, traceback
        return False

    async def execute(self, statement, params=None):
        query = str(statement)
        params = params or {}
        self.queries.append((query, params))
        if query.startswith("SELECT"):
            self.transaction_open = True
            record = next(
                (
                    candidate
                    for candidate in self.records
                    if candidate["id"] == params["id"]
                    and candidate["external_id"] == params["external_id"]
                    and candidate["source"] == "tmdb"
                    and candidate["type"] in ("series", "tv")
                ),
                None,
            )
            return FakeResult(record=record)
        if query.startswith("UPDATE public.content SET"):
            self.transaction_open = True
            record = next(
                (candidate for candidate in self.records if candidate["id"] == params["id"]),
                None,
            )
            if not record:
                return FakeResult()
            if self.before_update:
                callback, self.before_update = self.before_update, None
                callback(record)
            for field in UPDATE_FIELDS:
                if field in params and record.get(field) != params[f"original_{field}"]:
                    return FakeResult()
            for field in UPDATE_FIELDS:
                if field in params:
                    record[field] = params[field]
            return FakeResult(returned_id=record["id"])
        raise AssertionError(f"Unexpected SQL statement: {query}")

    async def commit(self):
        self.commits += 1
        self.transaction_open = False

    async def rollback(self):
        self.rollbacks += 1
        self.transaction_open = False


class FakeTMDB:
    def __init__(self, responses, before_request=None):
        self.responses = responses
        self.calls = []
        self.before_request = before_request

    async def tmdb_get(self, path, params, _client):
        del _client
        language = params["language"]
        self.calls.append((path, language))
        if self.before_request:
            self.before_request()
        response = self.responses[language]
        if isinstance(response, BaseException):
            raise response
        return response


class FakeRunTMDB:
    def __init__(self, errors=None, italian_404=(), no_overview=(), before_request=None):
        self.errors = errors or {}
        self.italian_404 = set(italian_404)
        self.no_overview = set(no_overview)
        self.before_request = before_request
        self.calls = []

    async def tmdb_get(self, path, params, _client):
        del _client
        external_id = path.rsplit("/", 1)[-1]
        language = params["language"]
        self.calls.append((external_id, language))
        if self.before_request:
            self.before_request()
        if external_id in self.errors:
            raise self.errors[external_id]
        if external_id in self.italian_404 and language == "it-IT":
            raise TMDBHTTPError(404)
        if external_id in self.no_overview:
            overview = ""
        elif language == "it-IT":
            overview = f"Descrizione italiana {external_id}"
        else:
            overview = f"English {external_id}"
        return localized(external_id, overview)


class FakeHttpClient:
    def __init__(self, **_kwargs):
        del _kwargs

    async def __aenter__(self):
        return self

    async def __aexit__(self, exc_type, exc_value, traceback):
        del exc_type, exc_value, traceback
        return False


def localized(external_id, overview):
    return {"id": int(external_id), "overview": overview}


class ReconcileSeriesDescriptionsTests(unittest.IsolatedAsyncioTestCase):
    def test_exactly_23_unique_target_pairs_are_configured(self):
        self.assertEqual(len(TARGET_RECORDS), 23)
        self.assertEqual(len({record_id for record_id, _ in TARGET_RECORDS}), 23)
        self.assertEqual(len({external_id for _, external_id in TARGET_RECORDS}), 23)
        self.assertTrue(all(re.fullmatch(r"[1-9][0-9]*", external_id) for _, external_id in TARGET_RECORDS))

    def test_dry_run_is_the_default(self):
        self.assertFalse(arguments([]).apply)

    async def test_read_transaction_is_closed_before_tmdb_requests(self):
        record = series_record()
        db = FakeDB(record)
        api = FakeTMDB(
            {"it-IT": localized(record["external_id"], "Descrizione italiana")},
            before_request=lambda: self.assertFalse(db.transaction_open),
        )

        report = await process_target(db, record["id"], record["external_id"], api)

        self.assertEqual(report["metadata_source"], "tmdb_italian")
        self.assertEqual(db.rollbacks, 1)

    async def test_italian_overview_is_selected_and_sets_not_needed(self):
        record = series_record()
        db = FakeDB(record)
        api = FakeTMDB({"it-IT": localized(record["external_id"], "Descrizione italiana")})

        report = await process_target(db, record["id"], record["external_id"], api, object())

        self.assertEqual(api.calls, [("tv/17887", "it-IT")])
        self.assertEqual(report["selected_description"], "Descrizione italiana")
        self.assertEqual(report["metadata_source"], "tmdb_italian")
        self.assertEqual(report["description_language"], "it-IT")
        self.assertEqual(report["translation_status"], "not_needed")
        self.assertTrue(report["would_update"])
        self.assertEqual(db.commits, 0)
        self.assertFalse(any(query.startswith("UPDATE") for query, _ in db.queries))

    async def test_english_overview_is_fallback_and_sets_pending(self):
        record = series_record()
        db = FakeDB(record)
        api = FakeTMDB(
            {
                "it-IT": localized(record["external_id"], "  "),
                "en-US": localized(record["external_id"], "English description"),
            }
        )

        report = await process_target(db, record["id"], record["external_id"], api, object())

        self.assertEqual([language for _, language in api.calls], ["it-IT", "en-US"])
        self.assertEqual(report["selected_description"], "English description")
        self.assertEqual(report["metadata_source"], "tmdb_english")
        self.assertEqual(report["description_language"], "en-US")
        self.assertEqual(report["translation_status"], "pending")

    async def test_italian_tmdb_description_replaces_existing_english_description(self):
        record = series_record(
            description="Existing English description",
            description_language="en-US",
            translation_status="pending",
        )
        db = FakeDB(record)
        api = FakeTMDB(
            {"it-IT": localized(record["external_id"], "Descrizione italiana")}
        )

        report = await process_target(db, record["id"], record["external_id"], api)

        self.assertEqual(report["selected_description"], "Descrizione italiana")
        self.assertEqual(report["description_language"], "it-IT")
        self.assertEqual(report["translation_status"], "not_needed")
        self.assertEqual(report["metadata_source"], "tmdb_italian")
        self.assertEqual(report["original_description"], "Existing English description")

    async def test_english_tmdb_description_is_selected_when_italian_is_unavailable(self):
        record = series_record(
            description="Existing English description",
            description_language="en-US",
            translation_status="pending",
        )
        db = FakeDB(record)
        api = FakeTMDB(
            {
                "it-IT": localized(record["external_id"], ""),
                "en-US": localized(record["external_id"], "Updated English description"),
            }
        )

        report = await process_target(db, record["id"], record["external_id"], api)

        self.assertEqual(report["selected_description"], "Updated English description")
        self.assertEqual(report["description_language"], "en-US")
        self.assertEqual(report["translation_status"], "pending")
        self.assertEqual(report["metadata_source"], "tmdb_english")

    async def test_both_overviews_missing_leave_description_and_unknown_status_unchanged(self):
        record = series_record(description=None, description_language=None, translation_status="unknown")
        db = FakeDB(record)
        api = FakeTMDB(
            {
                "it-IT": localized(record["external_id"], ""),
                "en-US": localized(record["external_id"], None),
            }
        )

        report = await process_target(db, record["id"], record["external_id"], api, apply=True)

        self.assertEqual(report["outcome"], "no_tmdb_description")
        self.assertEqual(db.record["description"], None)
        self.assertEqual(db.record["description_language"], None)
        self.assertEqual(db.record["translation_status"], "unknown")
        self.assertEqual(db.commits, 0)
        self.assertFalse(any(query.startswith("UPDATE") for query, _ in db.queries))

    async def test_existing_valid_description_is_not_cleared_when_tmdb_has_no_overview(self):
        record = series_record(description="Descrizione già valida")
        original = copy.deepcopy(record)
        db = FakeDB(record)
        api = FakeTMDB(
            {
                "it-IT": localized(record["external_id"], ""),
                "en-US": localized(record["external_id"], " "),
            }
        )

        report = await process_target(db, record["id"], record["external_id"], api, apply=True)

        self.assertEqual(report["outcome"], "no_tmdb_description")
        self.assertEqual(db.record, original)
        self.assertEqual(db.commits, 0)

    async def test_api_error_is_reported_without_updates(self):
        record = series_record()
        db = FakeDB(record)
        api = FakeTMDB({"it-IT": RuntimeError("TMDB unavailable HTTP 503")})

        report = await process_target(db, record["id"], record["external_id"], api, apply=True)

        self.assertEqual(report["outcome"], "tmdb_error")
        self.assertEqual(report["errors"][0]["language"], "it-IT")
        self.assertNotIn("503", report["errors"][0]["message"])
        self.assertEqual(db.commits, 0)
        self.assertFalse(any(query.startswith("UPDATE") for query, _ in db.queries))

    async def test_italian_404_uses_available_english_fallback(self):
        record = series_record()
        db = FakeDB(record)
        api = FakeTMDB(
            {
                "it-IT": TMDBHTTPError(404),
                "en-US": localized(record["external_id"], "English fallback"),
            }
        )

        report = await process_target(db, record["id"], record["external_id"], api)

        self.assertEqual([language for _, language in api.calls], ["it-IT", "en-US"])
        self.assertEqual(report["outcome"], "would_update")
        self.assertEqual(report["selected_description"], "English fallback")
        self.assertEqual(report["description_language"], "en-US")
        self.assertEqual(report["tmdb_not_found_languages"], ["it-IT"])
        self.assertEqual(report["errors"], [])

    async def test_english_404_is_missing_metadata_not_an_api_error(self):
        record = series_record()
        db = FakeDB(record)
        api = FakeTMDB(
            {
                "it-IT": localized(record["external_id"], ""),
                "en-US": TMDBHTTPError(404),
            }
        )

        report = await process_target(db, record["id"], record["external_id"], api)

        self.assertEqual(report["outcome"], "no_tmdb_description")
        self.assertEqual(report["tmdb_not_found_languages"], ["en-US"])
        self.assertEqual(report["errors"], [])
        self.assertFalse(report["would_update"])

    async def test_authentication_and_network_errors_are_not_missing_metadata(self):
        failures = (
            TMDBHTTPError(401),
            TMDBHTTPError(503, unavailable=True),
            httpx.TimeoutException("request timed out"),
            RuntimeError("TMDB network/timeout after bounded retries"),
        )
        for error in failures:
            with self.subTest(error=type(error).__name__):
                record = series_record()
                db = FakeDB(record)
                api = FakeTMDB({"it-IT": error})

                report = await process_target(
                    db, record["id"], record["external_id"], api, apply=True
                )

                self.assertEqual(report["outcome"], "tmdb_error")
                self.assertEqual(report["errors"][0]["language"], "it-IT")
                self.assertEqual(db.record["description"], None)
                self.assertEqual(db.commits, 0)

    async def test_english_api_error_does_not_clear_or_replace_the_description(self):
        record = series_record(description="Descrizione precedente")
        db = FakeDB(record)
        api = FakeTMDB(
            {
                "it-IT": localized(record["external_id"], ""),
                "en-US": RuntimeError("TMDB unavailable HTTP 503"),
            }
        )

        report = await process_target(db, record["id"], record["external_id"], api, apply=True)

        self.assertEqual(report["outcome"], "tmdb_error")
        self.assertEqual(report["errors"][0]["language"], "en-US")
        self.assertEqual(db.record["description"], "Descrizione precedente")
        self.assertEqual(db.commits, 0)
        self.assertFalse(any(query.startswith("UPDATE") for query, _ in db.queries))

    async def test_apply_updates_only_the_three_authorized_fields(self):
        record = series_record(title="Titolo invariato", cover_url="poster", original_language="ja")
        db = FakeDB(record)
        api = FakeTMDB({"it-IT": localized(record["external_id"], "Descrizione italiana")})

        report = await process_target(db, record["id"], record["external_id"], api, apply=True)

        update_query, _ = next(
            (query, params)
            for query, params in db.queries
            if query.startswith("UPDATE public.content SET")
        )
        assignments = update_query.split(" SET ", 1)[1].split(" WHERE ", 1)[0]
        self.assertEqual(
            {assignment.split("=", 1)[0].strip() for assignment in assignments.split(",")},
            set(UPDATE_FIELDS),
        )
        self.assertEqual(db.record["description"], "Descrizione italiana")
        self.assertEqual(db.record["description_language"], "it-IT")
        self.assertEqual(db.record["translation_status"], "not_needed")
        self.assertEqual(db.record["title"], "Titolo invariato")
        self.assertEqual(db.record["cover_url"], "poster")
        self.assertEqual(db.record["original_language"], "ja")
        self.assertTrue(report["updated"])
        self.assertEqual(db.commits, 1)

    async def test_repeated_apply_is_idempotent(self):
        record = series_record()
        db = FakeDB(record)
        api = FakeTMDB({"it-IT": localized(record["external_id"], "Descrizione italiana")})

        first = await process_target(db, record["id"], record["external_id"], api, apply=True)
        second = await process_target(db, record["id"], record["external_id"], api, apply=True)

        self.assertTrue(first["updated"])
        self.assertFalse(second["would_update"])
        self.assertFalse(second["updated"])
        self.assertEqual(db.commits, 1)

    async def test_concurrent_change_is_not_overwritten(self):
        record = series_record()
        db = FakeDB(record)
        db.before_update = lambda current: current.update(description="Aggiornamento concorrente")
        api = FakeTMDB({"it-IT": localized(record["external_id"], "Descrizione italiana")})

        report = await process_target(db, record["id"], record["external_id"], api, apply=True)

        self.assertEqual(report["outcome"], "concurrent_update")
        self.assertEqual(db.record["description"], "Aggiornamento concorrente")
        self.assertEqual(db.commits, 0)
        self.assertEqual(db.rollbacks, 2)

    async def test_target_id_and_external_id_must_match(self):
        db = FakeDB(series_record(external_id="999"))
        api = FakeTMDB({})

        report = await process_target(
            db, TARGET_RECORDS[0][0], TARGET_RECORDS[0][1], api, apply=True
        )

        self.assertEqual(report["outcome"], "target_not_found")
        self.assertEqual(api.calls, [])
        self.assertFalse(any(query.startswith("UPDATE") for query, _ in db.queries))

    async def test_run_processes_exactly_the_23_targets_and_reports_final_stats(self):
        target_records = [
            series_record(id=record_id, external_id=external_id)
            for record_id, external_id in TARGET_RECORDS
        ]
        unrelated = series_record(
            id="00000000-0000-0000-0000-000000000999",
            external_id="999",
        )
        db = FakeDB(records=[*target_records, unrelated])
        api = FakeRunTMDB(before_request=lambda: self.assertFalse(db.transaction_open))
        args = arguments(["--dry-run"])

        stats, output, _ = await self.invoke_run(db, api, args)

        selected_pairs = [
            (params["id"], params["external_id"])
            for query, params in db.queries
            if query.startswith("SELECT")
        ]
        self.assertEqual(selected_pairs, list(TARGET_RECORDS))
        self.assertEqual(len(api.calls), 23)
        self.assertEqual(stats["total_targets"], 23)
        self.assertEqual(stats["italian_descriptions"], 23)
        self.assertEqual(stats["english_fallbacks"], 0)
        self.assertEqual(stats["resolved_targets"], 23)
        self.assertEqual(stats["target_not_found"], 0)
        self.assertEqual(stats["would_update"], 23)
        self.assertEqual(stats["errors"], 0)
        self.assertTrue(stats["complete"])
        self.assertEqual(db.commits, 0)
        self.assertFalse(any(query.startswith("UPDATE") for query, _ in db.queries))
        entries = [json.loads(line) for line in output.splitlines()]
        self.assertEqual(sum(entry["event"] == "record" for entry in entries), 23)
        self.assertEqual(entries[-1]["event"], "summary")

    async def test_italian_404_fallback_counts_as_resolved_target(self):
        db = FakeDB(
            records=[
                series_record(id=record_id, external_id=external_id)
                for record_id, external_id in TARGET_RECORDS
            ]
        )
        api = FakeRunTMDB(italian_404=[TARGET_RECORDS[0][1]])

        stats, _, _ = await self.invoke_run(db, api, arguments(["--dry-run"]))

        self.assertEqual(stats["resolved_targets"], 23)
        self.assertEqual(stats["english_fallbacks"], 1)
        self.assertEqual(stats["errors"], 0)
        self.assertTrue(stats["complete"])

    async def test_no_tmdb_description_is_separate_from_errors_and_does_not_break_complete(self):
        missing_external_id = TARGET_RECORDS[0][1]
        db = FakeDB(
            records=[
                series_record(id=record_id, external_id=external_id)
                for record_id, external_id in TARGET_RECORDS
            ]
        )
        api = FakeRunTMDB(no_overview=[missing_external_id])

        stats, _, _ = await self.invoke_run(db, api, arguments(["--dry-run"]))

        self.assertEqual(stats["resolved_targets"], 22)
        self.assertEqual(stats["no_tmdb_description"], 1)
        self.assertEqual(stats["errors"], 0)
        self.assertEqual(stats["target_not_found"], 0)
        self.assertTrue(stats["complete"])

    async def test_missing_target_is_separate_from_technical_errors_and_incomplete(self):
        missing = TARGET_RECORDS[0]
        db = FakeDB(
            records=[
                series_record(id=record_id, external_id=external_id)
                for record_id, external_id in TARGET_RECORDS
                if (record_id, external_id) != missing
            ]
        )
        api = FakeRunTMDB()

        stats, _, _ = await self.invoke_run(db, api, arguments(["--dry-run"]))

        self.assertEqual(stats["target_not_found"], 1)
        self.assertEqual(stats["errors"], 0)
        self.assertEqual(stats["resolved_targets"], 22)
        self.assertFalse(stats["complete"])

    async def test_main_returns_nonzero_when_any_target_has_an_error(self):
        db = FakeDB(
            records=[
                series_record(id=record_id, external_id=external_id)
                for record_id, external_id in TARGET_RECORDS
            ]
        )
        first_external_id = TARGET_RECORDS[0][1]
        api = FakeRunTMDB(errors={first_external_id: TMDBHTTPError(401)})
        args = arguments(["--dry-run"])

        exit_code, output, _ = await self.invoke_main(db, api, args)

        summary = json.loads(output.splitlines()[-1])
        self.assertEqual(exit_code, 1)
        self.assertEqual(summary["errors"], 1)
        self.assertEqual(summary["target_not_found"], 0)
        self.assertFalse(summary["complete"])
        self.assertEqual(sum(entry["event"] == "record" for entry in map(json.loads, output.splitlines())), 23)

    async def test_main_returns_nonzero_when_report_write_fails(self):
        class FailingReport:
            closed = False

            def write(self, _content):
                del _content
                raise OSError("report disk failure")

            def close(self):
                self.closed = True

        db = FakeDB(
            records=[
                series_record(id=record_id, external_id=external_id)
                for record_id, external_id in TARGET_RECORDS
            ]
        )
        api = FakeRunTMDB()
        args = SimpleNamespace(apply=False, timeout=15, report="report.jsonl")
        report_file = FailingReport()

        with patch.object(Path, "open", return_value=report_file):
            exit_code, _, cleanup = await self.invoke_main(db, api, args)

        self.assertEqual(exit_code, 1)
        self.assertTrue(report_file.closed)
        cleanup.assert_awaited_once()
        self.assertEqual(db.commits, 0)
        self.assertFalse(any(query.startswith("UPDATE") for query, _ in db.queries))

    async def invoke_run(self, db, api, args):
        output = io.StringIO()
        with (
            patch.object(reconcile_module, "SessionLocal", return_value=db),
            patch.object(reconcile_module, "ExternalApiClient", return_value=api),
            patch.object(reconcile_module.httpx, "AsyncClient", FakeHttpClient),
            patch.object(
                reconcile_module, "dispose_engine", new_callable=AsyncMock
            ) as cleanup,
            redirect_stdout(output),
        ):
            stats = await run(args)
        return stats, output.getvalue(), cleanup

    async def invoke_main(self, db, api, args):
        output = io.StringIO()
        with (
            patch.object(reconcile_module, "arguments", return_value=args),
            patch.object(reconcile_module, "SessionLocal", return_value=db),
            patch.object(reconcile_module, "ExternalApiClient", return_value=api),
            patch.object(reconcile_module.httpx, "AsyncClient", FakeHttpClient),
            patch.object(
                reconcile_module, "dispose_engine", new_callable=AsyncMock
            ) as cleanup,
            redirect_stdout(output),
        ):
            exit_code = await reconcile_module.main()
        return exit_code, output.getvalue(), cleanup


if __name__ == "__main__":
    unittest.main()
