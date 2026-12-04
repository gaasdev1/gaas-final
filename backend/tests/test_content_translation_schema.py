import re
import unittest
from pathlib import Path

from sqlalchemy import DateTime, String

from app.models.entities import Content


MIGRATION_PATH = (
    Path(__file__).resolve().parents[1]
    / "supabase"
    / "migrations"
    / "20261202141207_content_translation_metadata.sql"
)


class ContentTranslationSchemaTests(unittest.TestCase):
    def test_model_declares_database_compatible_types_and_nullability(self):
        columns = Content.__table__.columns

        for name in ("title_language", "description_language"):
            with self.subTest(column=name):
                self.assertIs(type(columns[name].type), String)
                self.assertTrue(columns[name].nullable)

        translation_status = columns["translation_status"]
        self.assertIs(type(translation_status.type), String)
        self.assertFalse(translation_status.nullable)

        translated_at = columns["translated_at"]
        self.assertIsInstance(translated_at.type, DateTime)
        self.assertTrue(translated_at.type.timezone)
        self.assertTrue(translated_at.nullable)

    def test_translation_status_defaults_to_unknown_without_enum_constraint(self):
        column = Content.__table__.columns["translation_status"]

        self.assertEqual(column.default.arg, "unknown")
        self.assertEqual(str(column.server_default.arg), "'unknown'")
        self.assertFalse(any(constraint.__class__.__name__ == "CheckConstraint" for constraint in Content.__table__.constraints))

    def test_migration_adds_idempotent_columns_with_expected_nullability(self):
        migration = MIGRATION_PATH.read_text(encoding="utf-8")
        normalized = re.sub(r"\s+", " ", migration).lower()

        for column, sql_type in (
            ("title_language", "varchar"),
            ("description_language", "varchar"),
            ("translated_at", "timestamptz"),
        ):
            with self.subTest(column=column):
                self.assertIn(f"add column if not exists {column} {sql_type}", normalized)

        self.assertIn(
            "add column if not exists translation_status varchar not null default 'unknown'",
            normalized,
        )
        self.assertNotIn("alter column", normalized)
        self.assertNotRegex(normalized, r"\b(update|delete|drop table|check)\b")
        self.assertNotIn("original_language", normalized)
