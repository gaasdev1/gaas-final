"""Reconcile existing TMDB titles with Italian-first metadata.

Dry-run is the default. Use --apply to update only the selected fields in
public.content; no records or related rows are created.
"""
import argparse
import asyncio
import json
import logging
import os
import re
import sys
from pathlib import Path
from typing import Any
from uuid import UUID, uuid4

import httpx
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError

from app.config.settings import get_settings
from app.db import SessionLocal, dispose_engine
from app.ingestion.normalizers import clean_html
from app.services.external_clients import ExternalApiClient

logger = logging.getLogger("gaas.catalog_reconcile")
SUPPORTED_TYPES = {"movie": "movie", "series": "tv", "tv": "tv"}
LANGUAGES = {"it-IT", "en-US"}
PRESERVABLE_TRANSLATION_STATUSES = {
    "not_needed",
    "pending",
    "in_progress",
    "completed",
    "failed",
}
CONTENT_FIELDS = ("title", "description", "cover_url")
UPDATE_FIELDS = (
    "title",
    "description",
    "cover_url",
    "title_language",
    "description_language",
    "translation_status",
)
REQUIRED_COLUMNS = (
    "title_language",
    "description_language",
    "translation_status",
)
STATS = (
    "total_analyzed",
    "skipped_tmdb_not_found",
    "catalog_complete",
    "italian_complete",
    "english_fallback",
    "english_title",
    "english_description",
    "poster_fallback",
    "unreconcilable",
    "records_with_tmdb_errors",
    "records_with_errors",
    "would_update",
    "updated",
)
CHECKPOINT_VERSION = 3
ID_PATTERN = re.compile(r"[1-9][0-9]*\Z")


class ConcurrentUpdateError(RuntimeError):
    pass


class IncompleteRunError(RuntimeError):
    pass


def valid_external_id(value: Any) -> bool:
    return isinstance(value, str) and ID_PATTERN.fullmatch(value) is not None


def known_language(value: Any) -> str | None:
    return value if value in LANGUAGES else None


def _valid_text(value: Any) -> str | None:
    if not isinstance(value, str):
        return None
    value = value.strip()
    return value or None


def _localized_fields(details: dict[str, Any] | None, media_type: str, image_base: str) -> dict[str, str | None]:
    if not details:
        return {"title": None, "description": None, "cover_url": None}
    title_key = "title" if media_type == "movie" else "name"
    title = _valid_text(details.get(title_key))
    raw_description = details.get("overview")
    description = clean_html(raw_description) if isinstance(raw_description, str) else ""
    poster = _valid_text(details.get("poster_path"))
    cover = image_base.rstrip("/") + poster if poster and poster.startswith("/") else None
    return {
        "title": title,
        "description": description or None,
        "cover_url": cover,
    }


def _translation_status(
    title_language: str | None,
    description_language: str | None,
    current_status: Any,
) -> str:
    if title_language == "it-IT" and description_language == "it-IT":
        return "not_needed"
    if "en-US" in (title_language, description_language):
        return "pending"
    if current_status in PRESERVABLE_TRANSLATION_STATUSES:
        return current_status
    return "unknown"


def _error_entry(language: str, error: Exception) -> dict[str, str]:
    message = str(error).replace("\n", " ").strip()[:240]
    return {"language": language, "kind": type(error).__name__, "message": message}


async def reconcile_record(
    record: dict[str, Any],
    api: ExternalApiClient,
    image_base: str,
    client: httpx.AsyncClient,
) -> dict[str, Any]:
    """Build an Italian-first, idempotent update proposal for one existing row."""
    media_type = SUPPORTED_TYPES.get(record.get("type"))
    external_id = record.get("external_id")
    if not media_type or not valid_external_id(external_id):
        raise ValueError("Unsupported TMDB type or invalid external ID")

    path = f"{media_type}/{external_id}"
    errors: list[dict[str, str]] = []
    not_found_languages: set[str] = set()

    async def localized(language: str) -> dict[str, Any] | None:
        try:
            data = await api.tmdb_get(path, {"language": language}, client)
            if not isinstance(data, dict):
                raise ValueError("TMDB returned a non-object response")
            if str(data.get("id")) != external_id:
                raise ValueError("TMDB identity mismatch")
            return data
        except (httpx.HTTPError, RuntimeError, ValueError) as error:
            if isinstance(error, RuntimeError) and str(error) == "TMDB HTTP 404":
                not_found_languages.add(language)
            errors.append(_error_entry(language, error))
            return None

    italian_data = await localized("it-IT")
    italian = _localized_fields(italian_data, media_type, image_base)
    english_data = None
    if any(italian[field] is None for field in CONTENT_FIELDS):
        english_data = await localized("en-US")
    english = _localized_fields(english_data, media_type, image_base)
    skipped_tmdb_not_found = not_found_languages == LANGUAGES
    if skipped_tmdb_not_found:
        errors.clear()

    selected: dict[str, Any] = {}
    sources: dict[str, str] = {}
    field_languages: dict[str, str | None] = {}
    for field in CONTENT_FIELDS:
        existing_value = record.get(field)
        existing_text = _valid_text(existing_value) if field != "cover_url" else None
        existing_language = (
            known_language(record.get(f"{field}_language"))
            if field in ("title", "description")
            else None
        )
        if italian[field] is not None:
            selected[field] = italian[field]
            sources[field] = "tmdb_italian"
            field_languages[field] = "it-IT"
        elif field in ("title", "description") and existing_text and existing_language == "it-IT":
            selected[field] = existing_value
            sources[field] = "database_italian"
            field_languages[field] = "it-IT"
        elif field in ("title", "description") and existing_text and existing_language is None:
            selected[field] = existing_value
            sources[field] = "database_unknown"
            field_languages[field] = None
        elif english[field] is not None and (
            field == "cover_url" or not existing_text or existing_language == "en-US"
        ):
            selected[field] = english[field]
            sources[field] = "tmdb_english"
            field_languages[field] = "en-US"
        else:
            selected[field] = existing_value
            if field in ("title", "description") and existing_text and existing_language == "en-US":
                sources[field] = "database_english"
                field_languages[field] = "en-US"
            elif field == "cover_url" and _valid_text(existing_value):
                sources[field] = "database"
                field_languages[field] = None
            elif existing_text or _valid_text(existing_value):
                sources[field] = "database_unknown"
                field_languages[field] = None
            else:
                sources[field] = "unreconcilable"
                field_languages[field] = None

    def selected_language(field: str) -> str | None:
        if not _valid_text(selected[field]):
            return None
        if field_languages[field] is not None:
            return field_languages[field]
        if sources[field] == "database_unknown":
            return record.get(f"{field}_language")
        return None

    title_language = selected_language("title")
    description_language = selected_language("description")
    status = (
        record.get("translation_status")
        if skipped_tmdb_not_found
        else _translation_status(
            title_language,
            description_language,
            record.get("translation_status"),
        )
    )
    proposed = {
        **selected,
        "title_language": title_language,
        "description_language": description_language,
        "translation_status": status,
    }
    changes = (
        {}
        if skipped_tmdb_not_found
        else {field: value for field, value in proposed.items() if value != record.get(field)}
    )

    operations: list[str] = []
    if skipped_tmdb_not_found:
        operations.append("skipped_tmdb_not_found")
    else:
        for field in CONTENT_FIELDS:
            if selected[field] != record.get(field):
                operations.append(f"{field} <- {sources[field]}")
        for field in ("title_language", "description_language", "translation_status"):
            if proposed[field] != record.get(field):
                operations.append(f"{field} <- {proposed[field] or 'NULL'}")

    field_sources = {field: sources[field] for field in CONTENT_FIELDS}
    english_fallback = "tmdb_english" in field_sources.values()
    italian_complete = (title_language == "it-IT"and description_language == "it-IT")
    unreconcilable_fields = [
        field for field in CONTENT_FIELDS if not _valid_text(selected[field])
    ]
    unknown_language_fields = [
        field for field in CONTENT_FIELDS if sources[field] == "database_unknown"
    ]
    catalog_complete = not unreconcilable_fields
    unreconcilable = bool(unreconcilable_fields)
    return {
        "id": str(record["id"]),
        "type": record["type"],
        "external_id": external_id,
        "current_languages": {
            "title": known_language(record.get("title_language")) or "unknown",
            "description": known_language(record.get("description_language")) or "unknown",
        },
        "resulting_languages": {
            "title": known_language(title_language) or "unknown",
            "description": known_language(description_language) or "unknown",
            "poster": field_languages["cover_url"] or "unknown",
        },
        "field_sources": field_sources,
        "unreconcilable_fields": unreconcilable_fields,
        "unknown_language_fields": unknown_language_fields,
        "catalog_complete": catalog_complete,
        "italian_complete": italian_complete,
        "english_fallback": english_fallback,
        "unreconcilable": unreconcilable,
        "skipped_tmdb_not_found": skipped_tmdb_not_found,
        "tmdb_not_found_languages": sorted(not_found_languages),
        "skip_reason": "skipped_tmdb_not_found" if skipped_tmdb_not_found else None,
        "tmdb_errors": errors,
        "errors": [],
        "operations": operations or ["no changes"],
        "would_update": bool(changes),
        "changes": changes,
        "updated": False,
    }


async def verify_translation_columns(db) -> None:
    rows = await db.execute(
        text(
            """SELECT column_name
               FROM information_schema.columns
               WHERE table_schema='public' AND table_name='content'
                 AND column_name IN ('title_language','description_language',
                                     'translation_status')"""
        )
    )
    present = {row[0] for row in rows}
    missing = set(REQUIRED_COLUMNS) - present
    if missing:
        raise RuntimeError(
            "public.content is missing required reconciliation columns: "
            + ", ".join(sorted(missing))
        )


async def fetch_page(db, after_id: str | None, page_size: int) -> list[dict[str, Any]]:
    cursor = "AND id > CAST(:after_id AS uuid)" if after_id else ""
    params: dict[str, Any] = {"page_size": page_size}
    if after_id:
        params["after_id"] = after_id
    rows = await db.execute(
        text(
            f"""SELECT id,type,source,external_id,title,description,cover_url,
                       title_language,description_language,translation_status
                FROM public.content
                WHERE source='tmdb'
                  AND type IN ('movie','series','tv')
                  AND external_id ~ '^[1-9][0-9]*$'
                  {cursor}
                ORDER BY id
                LIMIT :page_size"""
        ),
        params,
    )
    return [dict(row) for row in rows.mappings().all()]


async def fetch_failed_record(db, record_id: str) -> dict[str, Any] | None:
    row = (
        await db.execute(
            text(
                """SELECT id,type,source,external_id,title,description,cover_url,
                          title_language,description_language,translation_status
                   FROM public.content
                   WHERE id=CAST(:id AS uuid) AND source='tmdb'
                     AND type IN ('movie','series','tv')
                     AND external_id ~ '^[1-9][0-9]*$'"""
            ),
            {"id": record_id},
        )
    ).mappings().first()
    return dict(row) if row else None


async def apply_content_changes(db, record: dict[str, Any], changes: dict[str, Any]) -> bool:
    if not changes:
        return False
    invalid = set(changes) - set(UPDATE_FIELDS)
    if invalid:
        raise ValueError("Attempted to update non-reconciliation columns")
    assignments = ", ".join(f"{field}=:{field}" for field in UPDATE_FIELDS if field in changes)
    result = await db.execute(
        text(
            f"""UPDATE public.content SET {assignments}
                WHERE id=CAST(:id AS uuid) AND source='tmdb'
                  AND type=:type AND external_id=:external_id
                  AND title IS NOT DISTINCT FROM :original_title
                  AND description IS NOT DISTINCT FROM :original_description
                  AND cover_url IS NOT DISTINCT FROM :original_cover_url
                  AND title_language IS NOT DISTINCT FROM :original_title_language
                  AND description_language IS NOT DISTINCT FROM :original_description_language
                  AND translation_status IS NOT DISTINCT FROM :original_translation_status
                RETURNING id"""
        ),
        {
            **changes,
            "id": record["id"],
            "type": record["type"],
            "external_id": record["external_id"],
            "original_title": record.get("title"),
            "original_description": record.get("description"),
            "original_cover_url": record.get("cover_url"),
            "original_title_language": record.get("title_language"),
            "original_description_language": record.get("description_language"),
            "original_translation_status": record.get("translation_status"),
        },
    )
    if result.scalar_one_or_none() is None:
        raise ConcurrentUpdateError("Catalog row changed since it was read")
    await db.commit()
    return True


def empty_stats() -> dict[str, int]:
    return {key: 0 for key in STATS}


def record_flags(report: dict[str, Any]) -> dict[str, int]:
    return {
        "skipped_tmdb_not_found": int(report["skipped_tmdb_not_found"]),
        "catalog_complete": int(report["catalog_complete"]),
        "italian_complete": int(report["italian_complete"]),
        "english_fallback": int(report["english_fallback"]),
        "english_title": int(report["field_sources"]["title"] == "tmdb_english"),
        "english_description": int(report["field_sources"]["description"] == "tmdb_english"),
        "poster_fallback": int(report["field_sources"]["cover_url"] == "tmdb_english"),
        "unreconcilable": int(report["unreconcilable"]),
        "records_with_tmdb_errors": int(bool(report["tmdb_errors"])),
        "records_with_errors": int(bool(report["errors"] or report["tmdb_errors"])),
        "would_update": int(report["would_update"]),
        "updated": int(report["updated"]),
    }


def adjust_stats(stats: dict[str, int], flags: dict[str, int], amount: int) -> None:
    for key, value in flags.items():
        stats[key] = max(0, stats.get(key, 0) + amount * value)


def checkpoint_state(path: Path, resume: bool) -> dict[str, Any]:
    candidates = []
    versions_dir = path.with_name(path.name + ".versions")
    if path.exists():
        candidates.append(path)
    if versions_dir.is_dir():
        candidates.extend(versions_dir.glob("checkpoint-*.json"))

    valid_states = []
    for candidate in candidates:
        try:
            state = json.loads(candidate.read_text(encoding="utf-8"))
        except (json.JSONDecodeError, UnicodeDecodeError, ValueError) as error:
            logger.warning("Ignoring invalid checkpoint snapshot %s: %s", candidate, error)
            continue
        if (
            not isinstance(state, dict)
            or state.get("version") != CHECKPOINT_VERSION
            or not isinstance(state.get("stats"), dict)
            or not isinstance(state.get("failed"), dict)
        ):
            logger.warning("Ignoring unsupported checkpoint snapshot %s", candidate)
            continue

        generation = state.get("checkpoint_generation", 0)
        if isinstance(generation, bool) or not isinstance(generation, int) or generation < 0:
            logger.warning("Ignoring checkpoint with invalid generation: %s", candidate)
            continue
        try:
            after_id = state.get("after_id")
            if after_id is not None:
                state["after_id"] = str(UUID(after_id))
        except (TypeError, ValueError):
            logger.warning("Ignoring checkpoint with invalid cursor: %s", candidate)
            continue

        pending = state.get("pending_record")
        if pending is not None and (
            not isinstance(pending, dict)
            or not isinstance(pending.get("id"), str)
            or not isinstance(pending.get("report"), dict)
            or not isinstance(pending.get("original_values"), dict)
        ):
            logger.warning("Ignoring checkpoint with invalid pending record: %s", candidate)
            continue
        state["checkpoint_generation"] = generation
        state.setdefault("pending_record", None)
        for key in STATS:
            state["stats"].setdefault(key, 0)
        valid_states.append(state)

    if resume:
        if not valid_states:
            if not candidates:
                raise RuntimeError(f"Resume checkpoint not found: {path}")
            raise RuntimeError(f"Invalid reconciliation checkpoint: {path}")
        return max(
            valid_states,
            key=lambda state: (
                state["checkpoint_generation"],
                state.get("after_id") or "",
                state["stats"].get("total_analyzed", 0),
            ),
        )

    return {
        "version": CHECKPOINT_VERSION,
        "after_id": None,
        "failed": {},
        "stats": empty_stats(),
        "complete": False,
        "checkpoint_generation": max(
            (state["checkpoint_generation"] for state in valid_states),
            default=0,
        ),
        "pending_record": None,
    }


def save_checkpoint(path: Path, state: dict[str, Any]) -> None:
    versions_dir = path.with_name(path.name + ".versions")
    versions_dir.mkdir(parents=True, exist_ok=True)
    generation = state.get("checkpoint_generation", 0) + 1
    snapshot = {**state, "checkpoint_generation": generation}
    snapshot_path = versions_dir / f"checkpoint-{generation:020d}-{uuid4().hex}.json"
    with snapshot_path.open("x", encoding="utf-8") as checkpoint_file:
        json.dump(snapshot, checkpoint_file, sort_keys=True)
        checkpoint_file.write("\n")
        checkpoint_file.flush()
        os.fsync(checkpoint_file.fileno())
    state["checkpoint_generation"] = generation


def report_payload(report: dict[str, Any]) -> dict[str, Any]:
    return {key: value for key, value in report.items() if key != "changes"}


def emit_report(entry: dict[str, Any], report_file) -> None:
    line = json.dumps(entry, ensure_ascii=False, default=str)
    print(line, flush=True)
    if report_file:
        report_file.write(line + "\n")
        report_file.flush()


async def process_record(
    db,
    record: dict[str, Any],
    api: ExternalApiClient,
    client: httpx.AsyncClient,
    image_base: str,
    apply: bool,
    before_apply=None,
) -> dict[str, Any]:
    report = await reconcile_record(record, api, image_base, client)
    if apply and report["would_update"]:
        if before_apply:
            await before_apply(report)
        try:
            report["updated"] = await apply_content_changes(db, record, report["changes"])
        except ConcurrentUpdateError as error:
            await db.rollback()
            report["errors"].append(
                {
                    "phase": "database",
                    "code": "concurrent_update",
                    "kind": type(error).__name__,
                    "message": str(error),
                }
            )
        except (SQLAlchemyError, RuntimeError, ValueError) as error:
            await db.rollback()
            report["errors"].append(
                {"phase": "database", "kind": type(error).__name__, "message": str(error)[:240]}
            )
    return report


async def run(args: argparse.Namespace) -> dict[str, int]:
    settings = get_settings()
    api = ExternalApiClient()
    api.tmdb_request_limit = args.max_requests
    state = checkpoint_state(Path(args.checkpoint), args.resume) if args.apply else None
    report_path = Path(args.report) if args.report else None
    report_file = report_path.open("a" if args.resume else "w", encoding="utf-8") if report_path else None
    try:
        async with SessionLocal() as db, httpx.AsyncClient(timeout=args.timeout) as client:
            await verify_translation_columns(db)
            stats = state["stats"] if state else empty_stats()
            if state:
                state["stats"] = stats
                save_checkpoint(Path(args.checkpoint), state)

            async def handle(
                record: dict[str, Any],
                retry_id: str | None = None,
                recovered_report: dict[str, Any] | None = None,
                recovered_previous_updated: int = 0,
            ) -> None:
                record_id = str(record["id"])
                previous_flags = state["failed"].pop(retry_id, None) if state and retry_id else None
                previous_updated = max(
                    previous_flags.get("updated", 0) if previous_flags else 0,
                    recovered_previous_updated,
                )
                if previous_flags:
                    adjust_stats(stats, previous_flags, -1)

                async def persist_pending(report: dict[str, Any]) -> None:
                    if not state:
                        return
                    state["pending_record"] = {
                        "id": record_id,
                        "retry_id": retry_id,
                        "previous_updated": previous_updated,
                        "original_values": {
                            field: record.get(field) for field in UPDATE_FIELDS
                        },
                        "report": report,
                    }
                    state["stats"] = stats
                    save_checkpoint(Path(args.checkpoint), state)

                report = recovered_report or await process_record(
                    db,
                    record,
                    api,
                    client,
                    settings.tmdb_image_base_url,
                    args.apply,
                    before_apply=persist_pending,
                )
                flags = record_flags(report)
                flags["updated"] = max(flags["updated"], previous_updated)
                if flags["records_with_errors"]:
                    logger.warning(
                        "Record %s needs retry (TMDB errors=%d, database errors=%d)",
                        record_id,
                        len(report["tmdb_errors"]),
                        len(report["errors"]),
                    )
                if state and retry_id:
                    adjust_stats(stats, flags, 1)
                else:
                    stats["total_analyzed"] += 1
                    adjust_stats(stats, flags, 1)
                emit_report({"event": "record", **report_payload(report)}, report_file)
                if state:
                    if flags["records_with_errors"]:
                        state["failed"][record_id] = flags
                    state["pending_record"] = None
                    state["complete"] = False
                    state["stats"] = stats
                    if retry_id is None:
                        state["after_id"] = record_id
                    save_checkpoint(Path(args.checkpoint), state)

            if state and state.get("pending_record"):
                pending = state["pending_record"]
                pending_record = await fetch_failed_record(db, pending["id"])
                if pending_record:
                    pending_report = pending["report"]
                    changes = pending_report.get("changes", {})
                    original_values = pending["original_values"]
                    expected_values = {
                        field: changes.get(field, original_values.get(field))
                        for field in UPDATE_FIELDS
                    }
                    if changes and all(
                        pending_record.get(field) == value
                        for field, value in expected_values.items()
                    ):
                        pending_report["updated"] = True
                        await handle(
                            pending_record,
                            retry_id=pending.get("retry_id"),
                            recovered_report=pending_report,
                            recovered_previous_updated=pending.get("previous_updated", 0),
                        )
                    else:
                        await handle(
                            pending_record,
                            retry_id=pending.get("retry_id"),
                            recovered_previous_updated=pending.get("previous_updated", 0),
                        )

            if state:
                for failed_id in list(state["failed"]):
                    failed_record = await fetch_failed_record(db, failed_id)
                    if failed_record:
                        await handle(failed_record, failed_id)

            after_id = state["after_id"] if state else None
            while True:
                records = await fetch_page(db, after_id, args.page_size)
                if not records:
                    break
                for record in records:
                    after_id = str(record["id"])
                    if state and after_id in state["failed"]:
                        continue
                    await handle(record)
                if len(records) < args.page_size:
                    break
            if state:
                unresolved_records = len(state["failed"]) + int(
                    state.get("pending_record") is not None
                )
                state["complete"] = unresolved_records == 0
                state["stats"] = stats
                save_checkpoint(Path(args.checkpoint), state)
            else:
                unresolved_records = stats["records_with_errors"]
            complete = unresolved_records == 0
            summary = {"event": "summary", "mode": "apply" if args.apply else "dry-run", **stats}
            summary["complete"] = complete
            summary["unresolved_records"] = unresolved_records
            emit_report(summary, report_file)
            logger.info(
                "Reconciliation finished: mode=%s complete=%s analyzed=%d updated=%d unresolved=%d",
                summary["mode"],
                complete,
                stats["total_analyzed"],
                stats["updated"],
                unresolved_records,
            )
            if not complete:
                raise IncompleteRunError(
                    f"Reconciliation incomplete; {unresolved_records} record(s) need retry"
                )
            return stats
    finally:
        if report_file:
            report_file.close()
        await dispose_engine()


def arguments(argv: list[str] | None = None) -> argparse.Namespace:
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--apply", action="store_true", help="Apply eligible field updates; default is dry-run")
    mode.add_argument("--dry-run", action="store_true", help="Explicitly select the read-only mode")
    parser.add_argument("--page-size", type=int, default=200)
    parser.add_argument("--timeout", type=float, default=15)
    parser.add_argument("--max-requests", type=int, default=6000)
    parser.add_argument("--checkpoint", default="gaas-reconcile-checkpoint.json")
    parser.add_argument("--resume", action="store_true", help="Resume an --apply run from its checkpoint")
    parser.add_argument("--report", help="Write the JSONL record report to this path as well as stdout")
    args = parser.parse_args(argv)
    if not 1 <= args.page_size <= 1000:
        parser.error("--page-size must be between 1 and 1000")
    if not 1 <= args.timeout <= 120:
        parser.error("--timeout must be between 1 and 120 seconds")
    if not 1 <= args.max_requests <= 15000:
        parser.error("--max-requests must be between 1 and 15000")
    if args.resume and not args.apply:
        parser.error("--resume requires --apply")
    return args


async def main() -> int:
    args = arguments()
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(message)s", stream=sys.stderr)
    try:
        await run(args)
        return 0
    except (OSError, RuntimeError, SQLAlchemyError, ValueError, json.JSONDecodeError) as error:
        logger.error("Catalog reconciliation stopped: %s", error)
        return 1


if __name__ == "__main__":
    raise SystemExit(asyncio.run(main()))
