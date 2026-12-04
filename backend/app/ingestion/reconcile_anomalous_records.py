"""Reconcile two verified TMDB catalog anomalies.

Dry-run is the default. Use --apply to atomically update only the whitelisted
content fields and add the verified series_details row.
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
from app.services.external_clients import ExternalApiClient

logger = logging.getLogger("gaas.anomalous_record_reconcile")

TARGETS = (
    {
        "id": "c7ae375c-a6f3-4797-9050-19ac6afbe729",
        "name": "Bloodline Killer",
        "kind": "bloodline",
        "initial_type": "movie",
        "initial_external_id": "1058710",
        "final_type": "movie",
        "final_external_id": "1058710",
    },
    {
        "id": "1e1667d3-dc6a-4f0c-bb88-996a48725f30",
        "name": "Lei e il gatto: Everything Flows",
        "kind": "series",
        "initial_type": "movie",
        "initial_external_id": "403064",
        "final_type": "series",
        "final_external_id": "67534",
    },
)

CONTENT_SNAPSHOT_FIELDS = (
    "type",
    "source",
    "external_id",
    "title",
    "description",
    "cover_url",
    "title_language",
    "description_language",
    "translation_status",
)
SERIES_DETAIL_FIELDS = (
    "number_of_seasons",
    "number_of_episodes",
    "episode_runtime_minutes",
    "in_production",
)
CONTENT_UPDATE_FIELDS = {
    "bloodline": ("description_language", "translation_status"),
    "series": ("type", "external_id", "description_language"),
}
VERIFIED_SERIES_DETAILS = {
    "number_of_seasons": 1,
    "number_of_episodes": 4,
    "episode_runtime_minutes": 8,
    "in_production": False,
}


class ConcurrentUpdateError(RuntimeError):
    """Raised when a whitelisted row changed after its snapshot was read."""


class TargetValidationError(ValueError):
    """Raised when a whitelisted record no longer matches verified facts."""


def _safe_error(error: Exception, phase: str) -> dict[str, str]:
    return {
        "phase": phase,
        "kind": type(error).__name__,
        "message": f"{phase.replace('_', ' ').capitalize()} failed",
    }


def _same_text(left: Any, right: Any) -> bool:
    return (
        isinstance(left, str)
        and isinstance(right, str)
        and " ".join(clean_html(left).split()).casefold()
        == " ".join(clean_html(right).split()).casefold()
    )


async def _tmdb_detail(api, path: str, language: str, client) -> dict[str, Any]:
    data = await api.tmdb_get(f"{path}", {"language": language}, client)
    if not isinstance(data, dict):
        raise TargetValidationError("TMDB returned a non-object response")
    return data


def _verify_identity(data: dict[str, Any], external_id: str) -> None:
    if str(data.get("id")) != external_id:
        raise TargetValidationError("TMDB identity mismatch")


def _snapshot_report(record: dict[str, Any]) -> dict[str, Any]:
    return {
        field: record.get(field)
        for field in CONTENT_SNAPSHOT_FIELDS
    } | {
        "movie_details": {
            "runtime_minutes": record.get("movie_runtime_minutes"),
            "tagline": record.get("movie_tagline"),
            "imdb_id": record.get("movie_imdb_id"),
        },
        "series_details": {
            field: record.get(f"series_{field}")
            for field in SERIES_DETAIL_FIELDS
        },
    }


def _series_details_match(record: dict[str, Any]) -> bool:
    return all(
        record.get(f"series_{field}") == value
        for field, value in VERIFIED_SERIES_DETAILS.items()
    )


async def _prepare_bloodline(record: dict[str, Any], api, client) -> dict[str, Any]:
    spec = TARGETS[0]
    if (
        record.get("type") != spec["initial_type"]
        or str(record.get("external_id")) != spec["initial_external_id"]
        or record.get("title") != spec["name"]
        or record.get("source") != "tmdb"
        or record.get("title_language") != "it-IT"
    ):
        raise TargetValidationError("Bloodline Killer no longer matches its verified identity")
    if record.get("description_language") not in (None, "en-US"):
        raise TargetValidationError("Bloodline Killer has a conflicting description language")
    if record.get("translation_status") not in ("unknown", "pending"):
        raise TargetValidationError("Bloodline Killer has a conflicting translation status")

    data = await _tmdb_detail(api, "movie/1058710", "en-US", client)
    _verify_identity(data, "1058710")
    if data.get("title") != "Bloodline Killer" or str(data.get("release_date", ""))[:4] != "2024":
        raise TargetValidationError("TMDB movie title or year no longer matches")
    if not _same_text(record.get("description"), data.get("overview")):
        raise TargetValidationError("TMDB English overview does not match the stored description")

    changes = {
        field: value
        for field, value in {
            "description_language": "en-US",
            "translation_status": "pending",
        }.items()
        if record.get(field) != value
    }
    return {
        "id": spec["id"],
        "name": spec["name"],
        "kind": spec["kind"],
        "original": _snapshot_report(record),
        "changes": changes,
        "series_details_to_insert": None,
        "outcome": "would_update" if changes else "no_change",
        "updated": False,
        "errors": [],
    }


async def _prepare_series(record: dict[str, Any], api, client) -> dict[str, Any]:
    spec = TARGETS[1]
    identity = (record.get("type"), str(record.get("external_id")))
    allowed_identities = {
        (spec["initial_type"], spec["initial_external_id"]),
        (spec["final_type"], spec["final_external_id"]),
    }
    if (
        identity not in allowed_identities
        or record.get("source") != "tmdb"
        or record.get("title") != spec["name"]
        or record.get("title_language") is not None
        or record.get("translation_status") != "unknown"
        or record.get("description_language") not in (None, "it-IT")
        or not record.get("description")
    ):
        raise TargetValidationError("Lei e il gatto no longer matches its verified identity")
    if record.get("movie_imdb_id") != "tt5321682":
        raise TargetValidationError("Existing movie_details identity is not the verified row")

    data = await _tmdb_detail(api, "tv/67534", "it-IT", client)
    _verify_identity(data, "67534")
    episode_runtime = data.get("episode_run_time")
    if (
        data.get("number_of_seasons") != VERIFIED_SERIES_DETAILS["number_of_seasons"]
        or data.get("number_of_episodes") != VERIFIED_SERIES_DETAILS["number_of_episodes"]
        or not isinstance(episode_runtime, list)
        or 8 not in episode_runtime
        or data.get("in_production") is not VERIFIED_SERIES_DETAILS["in_production"]
    ):
        raise TargetValidationError("TMDB series details no longer match the verified metadata")
    if not _same_text(record.get("description"), data.get("overview")):
        raise TargetValidationError("TMDB Italian overview does not match the stored description")
    if record.get("series_content_id") is not None and not _series_details_match(record):
        raise TargetValidationError("Existing series_details conflict with verified TMDB metadata")

    desired = {
        "type": "series",
        "external_id": "67534",
        "description_language": "it-IT",
    }
    changes = {
        field: value
        for field, value in desired.items()
        if record.get(field) != value
    }
    details_to_insert = (
        VERIFIED_SERIES_DETAILS.copy()
        if record.get("series_content_id") is None
        else None
    )
    return {
        "id": spec["id"],
        "name": spec["name"],
        "kind": spec["kind"],
        "original": _snapshot_report(record),
        "changes": changes,
        "series_details_to_insert": details_to_insert,
        "outcome": "would_update" if changes or details_to_insert else "no_change",
        "updated": False,
        "errors": [],
    }


async def load_records(db) -> dict[str, dict[str, Any]]:
    ids = [target["id"] for target in TARGETS]
    result = await db.execute(
        text(
            """SELECT c.id::text AS id, c.type, c.source, c.external_id, c.title,
                      c.description, c.cover_url, c.title_language,
                      c.description_language, c.translation_status,
                      m.runtime_minutes AS movie_runtime_minutes,
                      m.tagline AS movie_tagline, m.imdb_id AS movie_imdb_id,
                      s.content_id::text AS series_content_id,
                      s.number_of_seasons AS series_number_of_seasons,
                      s.number_of_episodes AS series_number_of_episodes,
                      s.episode_runtime_minutes AS series_episode_runtime_minutes,
                      s.in_production AS series_in_production
               FROM public.content c
               LEFT JOIN public.movie_details m ON m.content_id=c.id
               LEFT JOIN public.series_details s ON s.content_id=c.id
               WHERE c.id=ANY(CAST(:ids AS uuid[]))"""
        ),
        {"ids": ids},
    )
    records = {
        row["id"]: dict(row)
        for row in result.mappings().all()
    }
    await db.rollback()
    return records


async def _apply_plans(db, plans: list[dict[str, Any]]) -> None:
    try:
        for plan in plans:
            if not plan["changes"] and not plan["series_details_to_insert"]:
                continue
            original = plan["original"]
            values = {
                field: original[field]
                for field in CONTENT_SNAPSHOT_FIELDS
            }
            assignments = ", ".join(
                f"{field}=:{field}"
                for field in CONTENT_UPDATE_FIELDS[plan["kind"]]
                if field in plan["changes"]
            )
            if assignments:
                guard = " AND ".join(
                    f"{field} IS NOT DISTINCT FROM :original_{field}"
                    for field in CONTENT_SNAPSHOT_FIELDS
                )
                result = await db.execute(
                    text(
                        f"""UPDATE public.content SET {assignments}
                            WHERE id=CAST(:id AS uuid) AND source='tmdb'
                              AND {guard}
                            RETURNING id"""
                    ),
                    {
                        **plan["changes"],
                        "id": plan["id"],
                        **{
                            f"original_{field}": values[field]
                            for field in CONTENT_SNAPSHOT_FIELDS
                        },
                    },
                )
                if result.scalar_one_or_none() is None:
                    raise ConcurrentUpdateError("A target content row changed after it was read")
            elif plan["series_details_to_insert"]:
                guard = " AND ".join(
                    f"{field} IS NOT DISTINCT FROM :original_{field}"
                    for field in CONTENT_SNAPSHOT_FIELDS
                )
                result = await db.execute(
                    text(
                        f"""SELECT id FROM public.content
                            WHERE id=CAST(:id AS uuid) AND {guard}
                            FOR UPDATE"""
                    ),
                    {
                        "id": plan["id"],
                        **{
                            f"original_{field}": values[field]
                            for field in CONTENT_SNAPSHOT_FIELDS
                        },
                    },
                )
                if result.scalar_one_or_none() is None:
                    raise ConcurrentUpdateError("A target content row changed after it was read")

            details = plan["series_details_to_insert"]
            if details:
                result = await db.execute(
                    text(
                        """INSERT INTO public.series_details
                               (content_id, number_of_seasons, number_of_episodes,
                                episode_runtime_minutes, in_production)
                           VALUES (CAST(:id AS uuid), :number_of_seasons,
                                   :number_of_episodes, :episode_runtime_minutes,
                                   :in_production)
                           ON CONFLICT (content_id) DO NOTHING
                           RETURNING content_id"""
                    ),
                    {"id": plan["id"], **details},
                )
                if result.scalar_one_or_none() is None:
                    raise ConcurrentUpdateError("A series_details row appeared after it was read")
        if any(plan["changes"] or plan["series_details_to_insert"] for plan in plans):
            await db.commit()
    except (ConcurrentUpdateError, SQLAlchemyError):
        await db.rollback()
        raise


def emit_report(report: dict[str, Any], report_file) -> None:
    line = json.dumps(report, ensure_ascii=False, default=str)
    print(line, flush=True)
    if report_file:
        report_file.write(line + "\n")
        report_file.flush()


async def run(args: argparse.Namespace) -> dict[str, int | bool]:
    api = ExternalApiClient()
    report_file = None
    stats: dict[str, int | bool] = {
        "total_targets": len(TARGETS),
        "would_update": 0,
        "updated": 0,
        "errors": 0,
        "complete": False,
    }
    try:
        if args.report:
            report_file = Path(args.report).open("w", encoding="utf-8")
        async with SessionLocal() as db, httpx.AsyncClient(timeout=args.timeout) as client:
            records = await load_records(db)
            plans: list[dict[str, Any]] = []
            for target in TARGETS:
                record = records.get(target["id"])
                if record is None:
                    plans.append(
                        {
                            "id": target["id"],
                            "name": target["name"],
                            "kind": target["kind"],
                            "original": None,
                            "changes": {},
                            "series_details_to_insert": None,
                            "outcome": "target_not_found",
                            "updated": False,
                            "errors": [_safe_error(TargetValidationError(), "database_read")],
                        }
                    )
                    continue
                try:
                    prepare = _prepare_bloodline if target["kind"] == "bloodline" else _prepare_series
                    plans.append(await prepare(record, api, client))
                except (httpx.HTTPError, RuntimeError, ValueError) as error:
                    plans.append(
                        {
                            "id": target["id"],
                            "name": target["name"],
                            "kind": target["kind"],
                            "original": _snapshot_report(record),
                            "changes": {},
                            "series_details_to_insert": None,
                            "outcome": "verification_error",
                            "updated": False,
                            "errors": [_safe_error(error, "verification")],
                        }
                    )

            stats["would_update"] = sum(
                plan["outcome"] == "would_update" for plan in plans
            )
            stats["errors"] = sum(
                plan["outcome"] in ("target_not_found", "verification_error")
                for plan in plans
            )

            if args.apply and stats["errors"] == 0:
                try:
                    await _apply_plans(db, plans)
                    for plan in plans:
                        if plan["outcome"] == "would_update":
                            plan["outcome"] = "updated"
                            plan["updated"] = True
                    stats["updated"] = stats["would_update"]
                except ConcurrentUpdateError as error:
                    stats["errors"] = 1
                    for plan in plans:
                        if plan["outcome"] == "would_update":
                            plan["outcome"] = "concurrent_update"
                            plan["errors"].append(_safe_error(error, "database_update"))
                except SQLAlchemyError as error:
                    stats["errors"] = 1
                    for plan in plans:
                        if plan["outcome"] == "would_update":
                            plan["outcome"] = "database_error"
                            plan["errors"].append(_safe_error(error, "database_update"))

            for plan in plans:
                emit_report(
                    {
                        "event": "record",
                        **plan,
                        "series_details_to_insert": plan["series_details_to_insert"],
                    },
                    report_file,
                )
            stats["complete"] = stats["errors"] == 0
            emit_report(
                {
                    "event": "summary",
                    "mode": "apply" if args.apply else "dry-run",
                    **stats,
                },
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
    mode.add_argument("--apply", action="store_true", help="Apply the whitelisted changes")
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
        logger.error("Anomalous record reconciliation stopped (%s)", type(error).__name__)
        return 1


if __name__ == "__main__":
    raise SystemExit(asyncio.run(main()))
