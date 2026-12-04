import asyncio
import ssl
import tempfile
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import AsyncMock, patch

from app.maintenance.tmdb_language_metadata_report import (
    ReportCache,
    analyze_record,
    arguments,
    detect_language,
    propose_description_language,
    propose_title_language,
    read_candidates,
)


class FakeDetector:
    def __init__(self, top_code="it", top=0.97, runner="en", runner_value=0.01):
        self.top_code = top_code
        self.top = top
        self.runner = runner
        self.runner_value = runner_value

    def compute_language_confidence_values(self, _text):
        def language(code):
            return SimpleNamespace(
                iso_code_639_1=SimpleNamespace(value=code),
            )

        return [
            SimpleNamespace(language=language(self.top_code), value=self.top),
            SimpleNamespace(language=language(self.runner), value=self.runner_value),
        ]


class FakeReadOnlyConnection:
    def __init__(self, read_only="on"):
        self.read_only = read_only
        self.statements = []
        self.fetch_parameters = None
        self.closed = False

    async def execute(self, statement):
        self.statements.append(statement)

    async def fetchval(self, statement):
        self.statements.append(statement)
        return self.read_only

    async def fetch(self, statement, *args):
        self.statements.append(statement)
        self.fetch_parameters = args
        return []

    async def close(self):
        self.closed = True


class LanguageMetadataReportTests(unittest.TestCase):
    def test_limit_defaults_to_50_and_must_be_positive(self):
        self.assertEqual(arguments([]).limit, 50)
        self.assertEqual(arguments(["--limit", "12"]).limit, 12)
        with self.assertRaises(SystemExit):
            arguments(["--limit", "0"])

    def test_cache_can_reuse_or_refresh_saved_responses(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "cache.json"
            original = ReportCache(path)
            original.set_response("movie", "42", "it-IT", {"id": 42})
            original.save()

            reused = ReportCache(path)
            self.assertIsNotNone(reused.get("movie", "42", "it-IT"))

            refreshed = ReportCache(path, refresh=True)
            self.assertIsNone(refreshed.get("movie", "42", "it-IT"))

    def test_description_detector_requires_sufficient_text_and_confidence(self):
        detector = FakeDetector()
        short = detect_language("Breve descrizione", detector)
        self.assertFalse(short.accepted)
        self.assertEqual(short.reason, "text_too_short")

        ambiguous_detector = FakeDetector(top=0.61, runner_value=0.52)
        long_text = "Questa è una descrizione abbastanza lunga " * 4
        ambiguous = detect_language(long_text, ambiguous_detector)
        self.assertFalse(ambiguous.accepted)
        self.assertEqual(ambiguous.reason, "confidence_below_threshold")

        close_detector = FakeDetector(top=0.90, runner_value=0.82)
        close = detect_language(
            long_text,
            close_detector,
            minimum_confidence=0.85,
            minimum_margin=0.15,
        )
        self.assertFalse(close.accepted)
        self.assertEqual(close.reason, "language_ambiguous")

    def test_description_tmdb_match_is_preferred_and_conflicts_are_ambiguous(self):
        description = "A sufficiently long localized description " * 5
        italian = {"overview": description}
        english = {"overview": "An entirely different English overview " * 5}
        proposal = propose_description_language(description, italian, english, FakeDetector())
        self.assertEqual(proposal.language, "it-IT")
        self.assertEqual(proposal.source, "tmdb_localized_match+language_detector")

        conflicting = propose_description_language(
            description,
            italian,
            english,
            FakeDetector(top_code="en", top=0.99, runner="it", runner_value=0.0),
        )
        self.assertIsNone(conflicting.language)
        self.assertEqual(conflicting.source, "ambiguous")

        unsupported_conflict = propose_description_language(
            description,
            italian,
            english,
            FakeDetector(top_code="es", top=0.999, runner="it", runner_value=0.0),
        )
        self.assertIsNone(unsupported_conflict.language)
        self.assertEqual(unsupported_conflict.source, "ambiguous")

    def test_title_requires_a_unique_localized_match_and_ignores_original_title(self):
        italian = {"title": "Il titolo italiano", "original_title": "The original"}
        english = {"title": "The English title", "original_title": "The original"}
        matched = propose_title_language(
            "Il titolo italiano", "movie", italian, english, FakeDetector()
        )
        self.assertEqual(matched.language, "it-IT")
        self.assertEqual(matched.source, "tmdb_localized_match")

        same_locale_titles = {"title": "International", "original_title": "International"}
        ambiguous = propose_title_language(
            "International", "movie", same_locale_titles, same_locale_titles, FakeDetector()
        )
        self.assertIsNone(ambiguous.language)
        self.assertEqual(ambiguous.source, "ambiguous")

    def test_existing_language_value_is_never_proposed_for_overwrite(self):
        record = {
            "id": "content-1",
            "type": "movie",
            "external_id": "42",
            "title": "An English title",
            "original_title": "An English title",
            "original_language": "en",
            "description": "A sufficiently long English description " * 4,
            "title_language": "it-IT",
            "description_language": None,
        }
        row = analyze_record(
            record,
            {"title": "Titolo italiano", "overview": "Descrizione italiana " * 8},
            {"title": "An English title", "overview": record["description"]},
            FakeDetector(top_code="en"),
            [],
        )
        self.assertIsNone(row["proposed_title_language"])
        self.assertEqual(row["title_language_source"], "already_present")
        self.assertEqual(row["proposed_description_language"], "en-US")

    def test_candidate_query_verifies_read_only_before_select_and_rolls_back(self):
        connection = FakeReadOnlyConnection()
        tls = ssl.create_default_context()
        with (
            patch(
                "app.maintenance.tmdb_language_metadata_report.get_settings",
                return_value=SimpleNamespace(database_connection_mode="auto"),
            ),
            patch(
                "app.maintenance.tmdb_language_metadata_report.effective_database_url",
                side_effect=lambda url, _mode: url,
            ),
            patch(
                "app.maintenance.tmdb_language_metadata_report.engine_connect_args",
                return_value={"ssl": tls, "statement_cache_size": 0},
            ),
            patch(
                "app.maintenance.tmdb_language_metadata_report.asyncpg.connect",
                new=AsyncMock(return_value=connection),
            ),
        ):
            result = asyncio.run(
                read_candidates(
                    "postgresql+asyncpg://user:password@localhost:5432/db",
                    limit=50,
                )
            )

        self.assertEqual(result, [])
        self.assertEqual(connection.statements[0], "BEGIN READ ONLY")
        self.assertEqual(connection.statements[1], "SHOW transaction_read_only")
        self.assertTrue(connection.statements[2].lstrip().startswith("SELECT"))
        self.assertIn("ORDER BY type, external_id, id", connection.statements[2])
        self.assertIn("LIMIT $1", connection.statements[2])
        self.assertEqual(connection.fetch_parameters, (50,))
        self.assertEqual(connection.statements[3], "ROLLBACK")
        self.assertTrue(connection.closed)

    def test_candidate_query_stops_before_select_if_read_only_is_off(self):
        connection = FakeReadOnlyConnection(read_only="off")
        tls = ssl.create_default_context()
        with (
            patch(
                "app.maintenance.tmdb_language_metadata_report.get_settings",
                return_value=SimpleNamespace(database_connection_mode="auto"),
            ),
            patch(
                "app.maintenance.tmdb_language_metadata_report.effective_database_url",
                side_effect=lambda url, _mode: url,
            ),
            patch(
                "app.maintenance.tmdb_language_metadata_report.engine_connect_args",
                return_value={"ssl": tls, "statement_cache_size": 0},
            ),
            patch(
                "app.maintenance.tmdb_language_metadata_report.asyncpg.connect",
                new=AsyncMock(return_value=connection),
            ),
        ):
            with self.assertRaisesRegex(RuntimeError, "not read-only"):
                asyncio.run(
                    read_candidates(
                        "postgresql+asyncpg://user:password@localhost:5432/db",
                        limit=50,
                    )
                )

        self.assertEqual(connection.statements, ["BEGIN READ ONLY", "SHOW transaction_read_only", "ROLLBACK"])
        self.assertTrue(connection.closed)


if __name__ == "__main__":
    unittest.main()
