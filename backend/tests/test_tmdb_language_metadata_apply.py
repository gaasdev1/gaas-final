import asyncio
import csv
import tempfile
import unittest
from pathlib import Path
from uuid import UUID

from app.maintenance.tmdb_language_metadata_apply import (
    LanguageProposal,
    arguments,
    load_proposals,
    process_proposals,
)


CONTENT_ID = UUID("bb98aafe-a362-44ba-a367-113b9e8f9b46")
MISSING_ID = UUID("d42a6997-6d63-4ce4-bef2-ccf2917c93dd")


class FakeConnection:
    def __init__(self, rows=None, *, read_only="on", update_result=True, fail_update=False):
        self.rows = rows or []
        self.read_only = read_only
        self.update_result = update_result
        self.fail_update = fail_update
        self.statements = []
        self.updates = []

    async def execute(self, statement):
        self.statements.append(statement)

    async def fetchval(self, statement):
        self.statements.append(statement)
        return self.read_only

    async def fetch(self, statement, content_ids):
        self.statements.append(statement)
        return [row for row in self.rows if row["id"] in content_ids]

    async def fetchrow(self, statement, *parameters):
        self.statements.append(statement)
        self.updates.append((statement, parameters))
        if self.fail_update:
            raise RuntimeError("simulated update failure")
        if self.update_result:
            return {"id": parameters[0]}
        return None


class TMDBLanguageMetadataApplyTests(unittest.TestCase):
    def test_apply_requires_explicit_flag(self):
        self.assertFalse(arguments(["--csv", "report.csv"]).apply)
        self.assertTrue(arguments(["--csv", "report.csv", "--apply"]).apply)

    def _write_csv(self, directory, rows):
        path = Path(directory) / "proposals.csv"
        fields = (
            "content_id",
            "type",
            "proposed_title_language",
            "title_language_source",
            "proposed_description_language",
            "description_language_source",
            "decision",
        )
        with path.open("w", encoding="utf-8-sig", newline="") as output:
            writer = csv.DictWriter(output, fieldnames=fields)
            writer.writeheader()
            writer.writerows(rows)
        return path

    def test_csv_loads_only_actionable_scoped_non_null_proposals(self):
        with tempfile.TemporaryDirectory() as directory:
            path = self._write_csv(
                directory,
                [
                    {
                        "content_id": str(CONTENT_ID),
                        "type": "movie",
                        "proposed_title_language": "it-IT",
                        "title_language_source": "tmdb_localized_match",
                        "proposed_description_language": "",
                        "description_language_source": "ambiguous",
                        "decision": "partial_proposal",
                    },
                    {
                        "content_id": str(MISSING_ID),
                        "type": "series",
                        "proposed_title_language": "en-US",
                        "title_language_source": "tmdb_localized_match",
                        "proposed_description_language": "",
                        "description_language_source": "",
                        "decision": "ambiguous",
                    },
                    {
                        "content_id": "not-a-uuid",
                        "type": "tv",
                        "proposed_title_language": "it-IT",
                        "title_language_source": "tmdb_localized_match",
                        "proposed_description_language": "",
                        "description_language_source": "",
                        "decision": "proposal",
                    },
                    {
                        "content_id": "not-a-uuid",
                        "type": "movie",
                        "proposed_title_language": "",
                        "title_language_source": "",
                        "proposed_description_language": "",
                        "description_language_source": "",
                        "decision": "not_recoverable",
                    },
                ],
            )

            result = load_proposals(path)

        self.assertEqual(len(result.rows), 1)
        self.assertEqual(result.rows[0].content_id, CONTENT_ID)
        self.assertEqual(result.csv_stats["csv_rows"], 4)
        self.assertEqual(result.csv_stats["csv_rows_ignored_non_actionable"], 1)
        self.assertEqual(result.csv_stats["csv_rows_ignored_out_of_scope"], 1)
        self.assertEqual(result.csv_stats["csv_rows_without_proposals"], 1)

    def test_invalid_proposal_source_fails_closed(self):
        with tempfile.TemporaryDirectory() as directory:
            path = self._write_csv(
                directory,
                [
                    {
                        "content_id": str(CONTENT_ID),
                        "type": "movie",
                        "proposed_title_language": "it-IT",
                        "title_language_source": "ambiguous",
                        "proposed_description_language": "",
                        "description_language_source": "",
                        "decision": "proposal",
                    },
                ],
            )
            with self.assertRaisesRegex(ValueError, "invalid title-language proposal"):
                load_proposals(path)

    def test_dry_run_is_read_only_and_counts_existing_fields_and_missing_records(self):
        connection = FakeConnection(
            rows=[
                {
                    "id": CONTENT_ID,
                    "source": "tmdb",
                    "type": "movie",
                    "title_language": None,
                    "description_language": "en-US",
                }
            ]
        )
        proposals = [
            LanguageProposal(CONTENT_ID, "movie", "it-IT", "it-IT"),
            LanguageProposal(MISSING_ID, "series", "en-US", None),
        ]

        stats = asyncio.run(
            process_proposals(
                connection,
                proposals,
                {"csv_rows": 2},
                apply=False,
            )
        )

        self.assertEqual(connection.statements[:2], ["BEGIN READ ONLY", "SHOW transaction_read_only"])
        self.assertTrue(connection.statements[2].lstrip().startswith("SELECT"))
        self.assertEqual(connection.statements[-1], "ROLLBACK")
        self.assertFalse(connection.updates)
        self.assertEqual(stats["records_would_update"], 1)
        self.assertEqual(stats["records_skipped"], 1)
        self.assertEqual(stats["records_missing"], 1)
        self.assertEqual(stats["title_language_would_update"], 1)
        self.assertEqual(stats["description_language_skipped_existing"], 1)

    def test_apply_updates_only_null_language_fields_and_commits(self):
        connection = FakeConnection(
            rows=[
                {
                    "id": CONTENT_ID,
                    "source": "tmdb",
                    "type": "series",
                    "title_language": None,
                    "description_language": None,
                }
            ],
            read_only="off",
        )
        proposals = [LanguageProposal(CONTENT_ID, "series", "it-IT", "en-US")]

        stats = asyncio.run(
            process_proposals(
                connection,
                proposals,
                {"csv_rows": 1},
                apply=True,
            )
        )

        self.assertEqual(connection.statements[:2], ["BEGIN", "SHOW transaction_read_only"])
        self.assertEqual(connection.statements[-1], "COMMIT")
        statement, parameters = connection.updates[0]
        self.assertIn("SET title_language = $2, description_language = $3", statement)
        self.assertIn("source = 'tmdb'", statement)
        self.assertIn("type IN ('movie', 'series')", statement)
        self.assertIn("title_language IS NULL", statement)
        self.assertIn("description_language IS NULL", statement)
        self.assertEqual(parameters, (CONTENT_ID, "it-IT", "en-US"))
        for forbidden_column in (
            "original_language",
            "title =",
            "original_title",
            "description =",
            "translation_status",
        ):
            self.assertNotIn(forbidden_column, statement)
        self.assertEqual(stats["records_updated"], 1)
        self.assertEqual(stats["title_language_updated"], 1)
        self.assertEqual(stats["description_language_updated"], 1)

    def test_apply_description_when_title_is_already_set(self):
        connection = FakeConnection(
            rows=[
                {
                    "id": CONTENT_ID,
                    "source": "tmdb",
                    "type": "movie",
                    "title_language": "it-IT",
                    "description_language": None,
                }
            ],
            read_only="off",
        )

        stats = asyncio.run(
            process_proposals(
                connection,
                [LanguageProposal(CONTENT_ID, "movie", "en-US", "it-IT")],
                {"csv_rows": 1},
                apply=True,
            )
        )

        statement, parameters = connection.updates[0]
        self.assertIn("SET description_language = $2", statement)
        self.assertIn("description_language IS NULL", statement)
        self.assertNotIn("title_language IS NULL", statement)
        self.assertEqual(parameters, (CONTENT_ID, "it-IT"))
        self.assertEqual(stats["title_language_skipped_existing"], 1)
        self.assertEqual(stats["description_language_updated"], 1)

    def test_apply_title_when_description_is_already_set(self):
        connection = FakeConnection(
            rows=[
                {
                    "id": CONTENT_ID,
                    "source": "tmdb",
                    "type": "series",
                    "title_language": None,
                    "description_language": "en-US",
                }
            ],
            read_only="off",
        )

        stats = asyncio.run(
            process_proposals(
                connection,
                [LanguageProposal(CONTENT_ID, "series", "it-IT", "it-IT")],
                {"csv_rows": 1},
                apply=True,
            )
        )

        statement, parameters = connection.updates[0]
        self.assertIn("SET title_language = $2", statement)
        self.assertIn("title_language IS NULL", statement)
        self.assertNotIn("description_language IS NULL", statement)
        self.assertEqual(parameters, (CONTENT_ID, "it-IT"))
        self.assertEqual(stats["description_language_skipped_existing"], 1)
        self.assertEqual(stats["title_language_updated"], 1)

    def test_records_outside_tmdb_movie_series_scope_are_skipped(self):
        other_source_id = UUID("5dbfd0ee-a680-4588-a2af-4bdb914117eb")
        tv_id = UUID("f0c629a5-5225-493c-91b5-b3e493bdf183")
        connection = FakeConnection(
            rows=[
                {
                    "id": other_source_id,
                    "source": "other",
                    "type": "movie",
                    "title_language": None,
                    "description_language": None,
                },
                {
                    "id": tv_id,
                    "source": "tmdb",
                    "type": "tv",
                    "title_language": None,
                    "description_language": None,
                },
            ]
        )
        proposals = [
            LanguageProposal(other_source_id, "movie", "it-IT", None),
            LanguageProposal(tv_id, "series", "it-IT", None),
            LanguageProposal(MISSING_ID, "series", "en-US", None),
        ]

        stats = asyncio.run(
            process_proposals(
                connection,
                proposals,
                {"csv_rows": 3},
                apply=False,
            )
        )

        self.assertEqual(stats["records_out_of_scope"], 2)
        self.assertEqual(stats["records_missing"], 1)
        self.assertEqual(stats["records_skipped"], 3)
        self.assertEqual(stats["records_would_update"], 0)
        self.assertFalse(connection.updates)

    def test_update_error_rolls_back_without_commit(self):
        connection = FakeConnection(
            rows=[
                {
                    "id": CONTENT_ID,
                    "source": "tmdb",
                    "type": "movie",
                    "title_language": None,
                    "description_language": None,
                }
            ],
            read_only="off",
            fail_update=True,
        )

        with self.assertRaisesRegex(RuntimeError, "simulated update failure"):
            asyncio.run(
                process_proposals(
                    connection,
                    [LanguageProposal(CONTENT_ID, "movie", "it-IT", None)],
                    {"csv_rows": 1},
                    apply=True,
                )
            )

        self.assertEqual(connection.statements[-1], "ROLLBACK")
        self.assertNotIn("COMMIT", connection.statements)


if __name__ == "__main__":
    unittest.main()
