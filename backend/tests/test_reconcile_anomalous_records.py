import copy
import io
import json
import unittest
from contextlib import redirect_stdout
from unittest.mock import AsyncMock, patch

from sqlalchemy.exc import SQLAlchemyError

import app.ingestion.reconcile_anomalous_records as reconcile_module
from app.ingestion.reconcile_anomalous_records import (
    CONTENT_SNAPSHOT_FIELDS,
    CONTENT_UPDATE_FIELDS,
    SERIES_DETAIL_FIELDS,
    TARGETS,
    arguments,
    run,
)


BLOODLINE_DESCRIPTION = "An English overview verified against TMDB."
SERIES_DESCRIPTION = "Descrizione italiana verificata con TMDB."


def target_records():
    return [
        {
            "id": TARGETS[0]["id"],
            "type": "movie",
            "source": "tmdb",
            "external_id": "1058710",
            "title": "Bloodline Killer",
            "description": BLOODLINE_DESCRIPTION,
            "cover_url": "https://example.test/bloodline.jpg",
            "title_language": "it-IT",
            "description_language": None,
            "translation_status": "unknown",
            "movie_runtime_minutes": 94,
            "movie_tagline": "",
            "movie_imdb_id": None,
            "series_content_id": None,
            **{f"series_{field}": None for field in SERIES_DETAIL_FIELDS},
        },
        {
            "id": TARGETS[1]["id"],
            "type": "movie",
            "source": "tmdb",
            "external_id": "403064",
            "title": "Lei e il gatto: Everything Flows",
            "description": SERIES_DESCRIPTION,
            "cover_url": "https://example.test/cat.jpg",
            "title_language": None,
            "description_language": None,
            "translation_status": "unknown",
            "movie_runtime_minutes": 28,
            "movie_tagline": "",
            "movie_imdb_id": "tt5321682",
            "series_content_id": None,
            **{f"series_{field}": None for field in SERIES_DETAIL_FIELDS},
        },
    ]


class FakeResult:
    def __init__(self, rows=(), scalar=None):
        self.rows = list(rows)
        self.scalar = scalar

    def mappings(self):
        return self

    def all(self):
        return copy.deepcopy(self.rows)

    def scalar_one_or_none(self):
        return self.scalar


class FakeDB:
    def __init__(self, records=None):
        self.records = copy.deepcopy(records or target_records())
        self.queries = []
        self.commits = 0
        self.rollbacks = 0
        self.backup = None
        self.before_update = None
        self.insert_failure = False

    async def __aenter__(self):
        return self

    async def __aexit__(self, exc_type, exc_value, traceback):
        del exc_type, exc_value, traceback
        return False

    def _begin_write(self):
        if self.backup is None:
            self.backup = copy.deepcopy(self.records)

    async def execute(self, statement, params=None):
        query = str(statement)
        params = params or {}
        self.queries.append((query, dict(params)))
        if query.startswith("SELECT c.id::text AS id"):
            return FakeResult(self.records)
        if query.startswith("SELECT id FROM public.content"):
            record = next((row for row in self.records if row["id"] == params["id"]), None)
            if not record or any(
                record.get(field) != params[f"original_{field}"]
                for field in CONTENT_SNAPSHOT_FIELDS
            ):
                return FakeResult()
            return FakeResult(scalar=record["id"])
        if query.startswith("UPDATE public.content SET"):
            if self.before_update:
                callback, self.before_update = self.before_update, None
                callback(self.records[0])
            self._begin_write()
            record = next((row for row in self.records if row["id"] == params["id"]), None)
            if not record or any(
                record.get(field) != params[f"original_{field}"]
                for field in CONTENT_SNAPSHOT_FIELDS
            ):
                return FakeResult()
            changed_fields = set(params) - {
                "id",
                *(f"original_{field}" for field in CONTENT_SNAPSHOT_FIELDS),
            }
            if not changed_fields <= set(CONTENT_UPDATE_FIELDS["bloodline"]) | set(
                CONTENT_UPDATE_FIELDS["series"]
            ):
                raise AssertionError(f"Unexpected content fields: {changed_fields}")
            for field in changed_fields:
                record[field] = params[field]
            return FakeResult(scalar=record["id"])
        if query.startswith("INSERT INTO public.series_details"):
            self._begin_write()
            if self.insert_failure:
                raise SQLAlchemyError("simulated insert failure")
            record = next((row for row in self.records if row["id"] == params["id"]), None)
            if record["series_content_id"] is not None:
                return FakeResult()
            record["series_content_id"] = params["id"]
            for field in SERIES_DETAIL_FIELDS:
                record[f"series_{field}"] = params[field]
            return FakeResult(scalar=params["id"])
        raise AssertionError(f"Unexpected SQL statement: {query}")

    async def commit(self):
        self.commits += 1
        self.backup = None

    async def rollback(self):
        self.rollbacks += 1
        if self.backup is not None:
            self.records = self.backup
            self.backup = None


class FakeTMDB:
    def __init__(self):
        self.calls = []

    async def tmdb_get(self, path, params, _client):
        self.calls.append((path, params["language"]))
        if path == "movie/1058710":
            return {
                "id": 1058710,
                "title": "Bloodline Killer",
                "release_date": "2024-06-07",
                "overview": BLOODLINE_DESCRIPTION,
            }
        if path == "tv/67534":
            return {
                "id": 67534,
                "overview": SERIES_DESCRIPTION,
                "number_of_seasons": 1,
                "number_of_episodes": 4,
                "episode_run_time": [8],
                "in_production": False,
            }
        raise AssertionError(f"Unexpected TMDB path: {path}")


class FakeHttpClient:
    def __init__(self, **_kwargs):
        pass

    async def __aenter__(self):
        return self

    async def __aexit__(self, exc_type, exc_value, traceback):
        del exc_type, exc_value, traceback
        return False


class ReconcileAnomalousRecordsTests(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        self.db = FakeDB()
        self.api = FakeTMDB()

    def test_exact_whitelist_and_dry_run_default(self):
        self.assertEqual(
            [(target["id"], target["initial_external_id"]) for target in TARGETS],
            [
                ("c7ae375c-a6f3-4797-9050-19ac6afbe729", "1058710"),
                ("1e1667d3-dc6a-4f0c-bb88-996a48725f30", "403064"),
            ],
        )
        self.assertFalse(arguments([]).apply)

    async def test_dry_run_reports_exact_changes_without_database_writes(self):
        stats, output, _ = await self.invoke_run(arguments(["--dry-run"]))

        entries = [json.loads(line) for line in output.splitlines()]
        records = [entry for entry in entries if entry["event"] == "record"]
        self.assertEqual(len(records), 2)
        self.assertEqual(records[0]["changes"], {
            "description_language": "en-US",
            "translation_status": "pending",
        })
        self.assertEqual(records[1]["changes"], {
            "type": "series",
            "external_id": "67534",
            "description_language": "it-IT",
        })
        self.assertEqual(records[1]["series_details_to_insert"], {
            "number_of_seasons": 1,
            "number_of_episodes": 4,
            "episode_runtime_minutes": 8,
            "in_production": False,
        })
        self.assertEqual(stats["would_update"], 2)
        self.assertTrue(stats["complete"])
        self.assertEqual(self.db.commits, 0)
        self.assertFalse(any(query.startswith(("UPDATE", "INSERT")) for query, _ in self.db.queries))
        self.assertEqual(
            self.api.calls,
            [("movie/1058710", "en-US"), ("tv/67534", "it-IT")],
        )

    async def test_apply_changes_only_authorized_content_and_series_details(self):
        original_movie_details = {
            "movie_runtime_minutes": self.db.records[1]["movie_runtime_minutes"],
            "movie_tagline": self.db.records[1]["movie_tagline"],
            "movie_imdb_id": self.db.records[1]["movie_imdb_id"],
        }

        stats, output, _ = await self.invoke_run(arguments(["--apply"]))

        self.assertEqual(stats["updated"], 2)
        self.assertTrue(stats["complete"])
        self.assertEqual(self.db.commits, 1)
        self.assertEqual(self.db.records[0]["description_language"], "en-US")
        self.assertEqual(self.db.records[0]["translation_status"], "pending")
        self.assertEqual(self.db.records[0]["title_language"], "it-IT")
        series = self.db.records[1]
        self.assertEqual((series["type"], series["external_id"]), ("series", "67534"))
        self.assertEqual(series["description_language"], "it-IT")
        self.assertIsNone(series["title_language"])
        self.assertEqual(series["translation_status"], "unknown")
        self.assertEqual(
            {key: series[key] for key in original_movie_details},
            original_movie_details,
        )
        self.assertEqual(
            {field: series[f"series_{field}"] for field in SERIES_DETAIL_FIELDS},
            {
                "number_of_seasons": 1,
                "number_of_episodes": 4,
                "episode_runtime_minutes": 8,
                "in_production": False,
            },
        )
        write_queries = [
            query for query, _ in self.db.queries
            if query.startswith(("UPDATE", "INSERT"))
        ]
        self.assertEqual(len(write_queries), 3)
        self.assertTrue(all(query.startswith("UPDATE public.content SET") for query in write_queries[:2]))
        self.assertTrue(write_queries[2].startswith("INSERT INTO public.series_details"))
        self.assertFalse(any("movie_details" in query for query in write_queries))
        self.assertFalse(any(
            table in query
            for query in write_queries
            for table in ("swipes", "watchlist", "profiles")
        ))
        self.assertEqual(
            sum(json.loads(line)["event"] == "record" for line in output.splitlines()),
            2,
        )

    async def test_apply_is_idempotent(self):
        await self.invoke_run(arguments(["--apply"]))
        write_count = sum(
            query.startswith(("UPDATE", "INSERT")) for query, _ in self.db.queries
        )
        commits = self.db.commits

        stats, output, _ = await self.invoke_run(arguments(["--apply"]))

        self.assertEqual(stats["would_update"], 0)
        self.assertEqual(stats["updated"], 0)
        self.assertEqual(self.db.commits, commits)
        self.assertEqual(
            sum(query.startswith(("UPDATE", "INSERT")) for query, _ in self.db.queries),
            write_count,
        )
        self.assertTrue(all(
            json.loads(line).get("outcome") == "no_change"
            for line in output.splitlines()
            if json.loads(line).get("event") == "record"
        ))

    async def test_details_only_insert_still_locks_and_guards_content_snapshot(self):
        self.db.records[0]["description_language"] = "en-US"
        self.db.records[0]["translation_status"] = "pending"
        self.db.records[1].update(
            type="series",
            external_id="67534",
            description_language="it-IT",
        )

        stats, _, _ = await self.invoke_run(arguments(["--apply"]))

        self.assertEqual(stats["updated"], 1)
        self.assertTrue(any(
            query.startswith("SELECT id FROM public.content") and "FOR UPDATE" in query
            for query, _ in self.db.queries
        ))
        self.assertEqual(
            sum(query.startswith("UPDATE public.content SET") for query, _ in self.db.queries),
            0,
        )
        self.assertEqual(self.db.records[1]["series_episode_runtime_minutes"], 8)

    async def test_concurrent_change_aborts_the_whole_transaction(self):
        self.db.before_update = lambda row: row.update(description_language="it-IT")

        stats, output, _ = await self.invoke_run(arguments(["--apply"]))

        self.assertEqual(stats["updated"], 0)
        self.assertEqual(stats["errors"], 1)
        self.assertEqual(self.db.commits, 0)
        self.assertEqual(self.db.records[0]["description_language"], "it-IT")
        self.assertEqual(self.db.records[0]["translation_status"], "unknown")
        self.assertEqual((self.db.records[1]["type"], self.db.records[1]["external_id"]), ("movie", "403064"))
        records = [json.loads(line) for line in output.splitlines() if '"event": "record"' in line]
        self.assertTrue(any(record["outcome"] == "concurrent_update" for record in records))

    async def test_insert_failure_rolls_back_both_content_updates(self):
        self.db.insert_failure = True

        stats, _, _ = await self.invoke_run(arguments(["--apply"]))

        self.assertEqual(stats["updated"], 0)
        self.assertEqual(stats["errors"], 1)
        self.assertEqual(self.db.commits, 0)
        self.assertEqual(self.db.records[0]["description_language"], None)
        self.assertEqual(self.db.records[0]["translation_status"], "unknown")
        self.assertEqual((self.db.records[1]["type"], self.db.records[1]["external_id"]), ("movie", "403064"))
        self.assertEqual(self.db.records[1]["series_content_id"], None)

    async def test_series_details_conflict_is_not_overwritten(self):
        record = self.db.records[1]
        record["series_content_id"] = record["id"]
        record["series_number_of_seasons"] = 1
        record["series_number_of_episodes"] = 3
        record["series_episode_runtime_minutes"] = 8
        record["series_in_production"] = False

        stats, output, _ = await self.invoke_run(arguments(["--apply"]))

        self.assertEqual(stats["updated"], 0)
        self.assertEqual(stats["errors"], 1)
        self.assertEqual(self.db.commits, 0)
        self.assertEqual(record["series_number_of_episodes"], 3)
        records = [json.loads(line) for line in output.splitlines() if '"event": "record"' in line]
        self.assertTrue(any(record["outcome"] == "verification_error" for record in records))

    async def invoke_run(self, args):
        output = io.StringIO()
        with (
            patch.object(reconcile_module, "SessionLocal", return_value=self.db),
            patch.object(reconcile_module, "ExternalApiClient", return_value=self.api),
            patch.object(reconcile_module.httpx, "AsyncClient", FakeHttpClient),
            patch.object(reconcile_module, "dispose_engine", new_callable=AsyncMock) as cleanup,
            redirect_stdout(output),
        ):
            stats = await run(args)
        return stats, output.getvalue(), cleanup


if __name__ == "__main__":
    unittest.main()
