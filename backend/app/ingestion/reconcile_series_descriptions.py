"""Reconcile descriptions for the explicitly listed existing TMDB series.

Dry-run is the default. Use --apply to update only description-related fields
on the listed rows in public.content.
"""
import argparse
import asyncio
import json
import logging
import sys
from pathlib import Path
from typing import Any

import httpx
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError

from app.db import SessionLocal, dispose_engine
from app.ingestion.normalizers import clean_html
from app.services.external_clients import ExternalApiClient, TMDBHTTPError

logger = logging.getLogger("gaas.series_description_reconcile")

TARGET_RECORDS = (
    ("04658f27-af39-42a7-9c1d-10d136b75dba", "17887"),
    ("9ecf2ff4-8be2-4264-9cb1-c9c4143cb098", "50821"),
    ("93fe5b21-8e2c-4548-a804-2de26fd7c7fb", "32415"),
    ("c78350eb-aa70-44e3-b1cb-2de8c51dffeb", "1871"),
    ("f6bb9039-defc-462f-a565-b2f4df1a64bb", "13945"),
    ("0cf9b24f-3201-4f2f-bdbd-cfed5336544c", "270462"),
    ("1cb14fd2-501a-4b63-b8e4-afcba2e687d3", "61818"),
    ("075190db-d1e9-4454-9595-bd74f445b6a5", "14424"),
    ("e21f124d-676c-45ad-90d3-d32e502720a0", "14610"),
    ("26ebb1e3-8338-4bc9-8779-e5b7e04aa9c9", "94722"),
    ("4e7313cf-5f11-40c8-ae50-b2c913bafa58", "2224"),
    ("88cf8e45-646c-4655-bb2b-4457e30957c4", "63770"),
    ("d65de04b-48df-4c5b-9876-f2e59ae06ac4", "59941"),
    ("bbc38364-aa2d-450a-95ca-5af37dc6566a", "2261"),
    ("56c8ba6e-bda9-4a6b-ba8e-5b59d23bcdc2", "22980"),
    ("8be706f9-b881-4c2c-b6e3-3e1ea721b213", "65270"),
    ("5ae44d15-b2f9-483b-8be1-7b350ac2afee", "33238"),
    ("f3d24cc6-8d64-451c-925d-c7f7043002dc", "5092"),
    ("ab15a758-c2c8-494f-a147-9f8cfecb4f38", "70672"),
    ("b26311b7-7742-440d-ac00-b8f12562f6c7", "112527"),
    ("72d4abb1-14cd-43cd-b4b9-0a81b648ef69", "237020"),
    ("b22a0bcd-4f74-4a40-9cd9-f16233754aba", "19530"),
    ("2d6a43c0-ca88-4b5e-bbbd-fccf980c6bd9", "228091"),
)
UPDATE_FIELDS = ("description", "description_language", "translation_status")


class ConcurrentUpdateError(RuntimeError):
    """Raised when a target row changes after it was read."""


class TMDBNotFoundError(RuntimeError):
    """Raised when TMDB confirms that a localized record does not exist."""


def valid_overview(value: Any) -> str | None:
    if not isinstance(value, str):
        return None
    cleaned = clean_html(value)
    return cleaned or None


def _record_report(record_id: str, external_id: str) -> dict[str, Any]:
    return {
        "id": record_id,
        "external_id": external_id,
        "outcome": "pending",
        "original_description": None,
        "selected_description": None,
        "metadata_source": None,
        "description_language": None,
        "translation_status": None,
        "tmdb_not_found_languages": [],
        "would_update": False,
        "updated": False,
        "errors": [],
    }


def _error(phase: str, language: str | None, error: Exception) -> dict[str, Any]:
    entry: dict[str, Any] = {
        "phase": phase,
        "kind": type(error).__name__,
        "message": f"{phase.capitalize()} operation failed",
    }
    if language:
        entry["language"] = language
    return entry


async def _localized_overview(
    api: ExternalApiClient,
    client: httpx.AsyncClient | None,
    external_id: str,
    language: str,
) -> str | None:
    try:
        data = await api.tmdb_get(f"tv/{external_id}", {"language": language}, client)
    except TMDBHTTPError as error:
        if error.status_code == 404:
            raise TMDBNotFoundError from None
        raise
    except httpx.HTTPStatusError as error:
        if error.response.status_code == 404:
            raise TMDBNotFoundError from None
        raise
    if not isinstance(data, dict):
        raise ValueError("TMDB returned a non-object response")
    if str(data.get("id")) != external_id:
        raise ValueError("TMDB identity mismatch")
    return valid_overview(data.get("overview"))


async def process_target(
    db,
    record_id: str,
    external_id: str,
    api: ExternalApiClient,
    client: httpx.AsyncClient | None = None,
    apply: bool = False,
) -> dict[str, Any]:
    report = _record_report(record_id, external_id)
    try:
        result = await db.execute(
            text(
                """SELECT id, external_id, type, source, description,
                          description_language, translation_status
                   FROM public.content
                   WHERE id=CAST(:id AS uuid) AND external_id=:external_id
                     AND source='tmdb' AND type IN ('series','tv')"""
            ),
            {"id": record_id, "external_id": external_id},
        )
        row = result.mappings().first()
        record = dict(row) if row else None
        await db.rollback()
    except SQLAlchemyError as error:
        await db.rollback()
        report["outcome"] = "database_error"
        report["errors"].append(_error("database_read", None, error))
        return report

    if not record:
        report["outcome"] = "target_not_found"
        report["errors"].append(
            {
                "phase": "database_read",
                "kind": "TargetNotFound",
                "message": "The specified ID/external_id pair is not an eligible TMDB series",
            }
        )
        return report

    original_description = record.get("description")
    original_language = record.get("description_language")
    original_status = record.get("translation_status")
    report.update(
        {
            "original_description": original_description,
            "selected_description": original_description,
            "metadata_source": "database_preserved",
            "description_language": original_language,
            "translation_status": original_status,
        }
    )

    try:
        italian_overview = await _localized_overview(api, client, external_id, "it-IT")
    except TMDBNotFoundError:
        report["tmdb_not_found_languages"].append("it-IT")
        italian_overview = None
    except (httpx.HTTPError, RuntimeError, ValueError) as error:
        report["outcome"] = "tmdb_error"
        report["errors"].append(_error("tmdb", "it-IT", error))
        return report

    if italian_overview:
        selected_description = italian_overview
        selected_language = "it-IT"
        selected_status = "not_needed"
        metadata_source = "tmdb_italian"
    else:
        try:
            english_overview = await _localized_overview(api, client, external_id, "en-US")
        except TMDBNotFoundError:
            report["tmdb_not_found_languages"].append("en-US")
            english_overview = None
        except (httpx.HTTPError, RuntimeError, ValueError) as error:
            report["outcome"] = "tmdb_error"
            report["errors"].append(_error("tmdb", "en-US", error))
            return report
        if english_overview:
            selected_description = english_overview
            selected_language = "en-US"
            selected_status = "pending"
            metadata_source = "tmdb_english"
        else:
            report["outcome"] = "no_tmdb_description"
            return report

    changes = {
        "description": selected_description,
        "description_language": selected_language,
        "translation_status": selected_status,
    }
    changes = {
        field: value
        for field, value in changes.items()
        if value != record.get(field)
    }
    report.update(
        {
            "selected_description": selected_description,
            "metadata_source": metadata_source,
            "description_language": selected_language,
            "translation_status": selected_status,
            "would_update": bool(changes),
            "outcome": "no_change" if not changes else "would_update",
        }
    )
    if not apply or not changes:
        return report

    assignments = ", ".join(f"{field}=:{field}" for field in UPDATE_FIELDS if field in changes)
    try:
        update_result = await db.execute(
            text(
                f"""UPDATE public.content SET {assignments}
                    WHERE id=CAST(:id AS uuid) AND source='tmdb'
                      AND type=:type AND external_id=:external_id
                      AND description IS NOT DISTINCT FROM :original_description
                      AND description_language IS NOT DISTINCT FROM :original_description_language
                      AND translation_status IS NOT DISTINCT FROM :original_translation_status
                    RETURNING id"""
            ),
            {
                **changes,
                "id": record_id,
                "type": record["type"],
                "external_id": external_id,
                "original_description": original_description,
                "original_description_language": original_language,
                "original_translation_status": original_status,
            },
        )
        if update_result.scalar_one_or_none() is None:
            raise ConcurrentUpdateError("Catalog row changed since it was read")
        await db.commit()
        report["updated"] = True
        report["outcome"] = "updated"
    except ConcurrentUpdateError as error:
        await db.rollback()
        report["outcome"] = "concurrent_update"
        report["errors"].append(_error("database_update", None, error))
    except SQLAlchemyError as error:
        await db.rollback()
        report["outcome"] = "database_error"
        report["errors"].append(_error("database_update", None, error))
    return report


def emit_report(report: dict[str, Any], report_file) -> None:
    line = json.dumps(report, ensure_ascii=False, default=str)
    print(line, flush=True)
    if report_file:
        report_file.write(line + "\n")
        report_file.flush()


async def run(args: argparse.Namespace) -> dict[str, int | bool]:
    api = ExternalApiClient()
    api.tmdb_request_limit = len(TARGET_RECORDS) * 2
    report_file = None
    stats: dict[str, int | bool] = {
        "total_targets": len(TARGET_RECORDS),
        "italian_descriptions": 0,
        "english_fallbacks": 0,
        "resolved_targets": 0,
        "no_tmdb_description": 0,
        "target_not_found": 0,
        "would_update": 0,
        "updated": 0,
        "errors": 0,
        "complete": False,
    }
    try:
        if args.report:
            report_file = Path(args.report).open("w", encoding="utf-8")
        async with SessionLocal() as db, httpx.AsyncClient(timeout=args.timeout) as client:
            for record_id, external_id in TARGET_RECORDS:
                report = await process_target(
                    db, record_id, external_id, api, client, apply=args.apply
                )
                outcome = report["outcome"]
                if outcome == "target_not_found":
                    stats["target_not_found"] += 1
                elif outcome in ("tmdb_error", "database_error", "concurrent_update"):
                    stats["errors"] += 1
                elif outcome == "no_tmdb_description":
                    stats["no_tmdb_description"] += 1
                elif report["metadata_source"] == "tmdb_italian":
                    stats["italian_descriptions"] += 1
                    stats["resolved_targets"] += 1
                elif report["metadata_source"] == "tmdb_english":
                    stats["english_fallbacks"] += 1
                    stats["resolved_targets"] += 1
                stats["would_update"] += int(report["would_update"])
                stats["updated"] += int(report["updated"])
                emit_report({"event": "record", **report}, report_file)

            stats["complete"] = not (stats["errors"] or stats["target_not_found"])
            emit_report(
                {"event": "summary", "mode": "apply" if args.apply else "dry-run", **stats},
                report_file,
            )
        return stats
    finally:
        try:
            if report_file:
                report_file.close()
        finally:
            await dispose_engine()


def arguments(argv: list[str] | None = None) -> argparse.Namespace:
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--apply", action="store_true", help="Apply eligible description updates")
    mode.add_argument("--dry-run", action="store_true", help="Explicitly select read-only mode")
    parser.add_argument("--timeout", type=float, default=15)
    parser.add_argument("--report", help="Write the JSONL report to this path as well as stdout")
    args = parser.parse_args(argv)
    if not 1 <= args.timeout <= 120:
        parser.error("--timeout must be between 1 and 120 seconds")
    return args


async def main() -> int:
    args = arguments()
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(message)s", stream=sys.stderr)
    try:
        result = await run(args)
        return 0 if result["complete"] else 1
    except (OSError, RuntimeError, SQLAlchemyError, ValueError) as error:
        logger.error(
            "Series description reconciliation stopped (%s)",
            type(error).__name__,
        )
        return 1


if __name__ == "__main__":
    raise SystemExit(asyncio.run(main()))
