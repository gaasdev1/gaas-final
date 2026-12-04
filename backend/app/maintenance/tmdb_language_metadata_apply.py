"""Safely apply language proposals from a TMDB metadata CSV report."""

import argparse
import asyncio
import csv
import json
import ssl
from dataclasses import dataclass
from pathlib import Path
from typing import Any
from uuid import UUID

import asyncpg
from sqlalchemy.engine import make_url

from app.config.settings import get_settings
from app.db import effective_database_url, engine_connect_args


EXPECTED_PROJECT_REF = "hufqtizjaeanunzbnptc"
ALLOWED_LANGUAGES = {"it-IT", "en-US"}
ALLOWED_DECISIONS = {"proposal", "partial_proposal"}
ALLOWED_PROPOSAL_SOURCES = {
    "language_detector",
    "tmdb_localized_match",
    "tmdb_localized_match+language_detector",
}
REQUIRED_FIELDS = {
    "content_id",
    "type",
    "proposed_title_language",
    "title_language_source",
    "proposed_description_language",
    "description_language_source",
    "decision",
}


@dataclass(frozen=True)
class LanguageProposal:
    content_id: UUID
    content_type: str
    title_language: str | None
    description_language: str | None


@dataclass(frozen=True)
class ProposalInput:
    rows: list[LanguageProposal]
    csv_stats: dict[str, int]


def load_proposals(path: Path) -> ProposalInput:
    rows: list[LanguageProposal] = []
    stats = {
        "csv_rows": 0,
        "csv_rows_without_proposals": 0,
        "csv_rows_ignored_non_actionable": 0,
        "csv_rows_ignored_out_of_scope": 0,
    }
    seen_ids: set[UUID] = set()

    with path.open(encoding="utf-8-sig", newline="") as source:
        reader = csv.DictReader(source)
        if not reader.fieldnames or len(reader.fieldnames) != len(set(reader.fieldnames)):
            raise ValueError("CSV header is missing or contains duplicate columns")
        missing_fields = REQUIRED_FIELDS.difference(reader.fieldnames)
        if missing_fields:
            raise ValueError(f"CSV is missing required columns: {', '.join(sorted(missing_fields))}")

        for line_number, record in enumerate(reader, start=2):
            stats["csv_rows"] += 1
            if None in record:
                raise ValueError(f"CSV row {line_number} has more values than the header")

            title_value = (record.get("proposed_title_language") or "").strip() or None
            description_value = (record.get("proposed_description_language") or "").strip() or None
            if not title_value and not description_value:
                stats["csv_rows_without_proposals"] += 1
                continue

            if (record.get("decision") or "").strip() not in ALLOWED_DECISIONS:
                stats["csv_rows_ignored_non_actionable"] += 1
                continue

            content_type = (record.get("type") or "").strip()
            if content_type not in {"movie", "series"}:
                stats["csv_rows_ignored_out_of_scope"] += 1
                continue

            if title_value and (
                title_value not in ALLOWED_LANGUAGES
                or (record.get("title_language_source") or "").strip() not in ALLOWED_PROPOSAL_SOURCES
            ):
                raise ValueError(f"CSV row {line_number} has an invalid title-language proposal")
            if description_value and (
                description_value not in ALLOWED_LANGUAGES
                or (record.get("description_language_source") or "").strip()
                not in ALLOWED_PROPOSAL_SOURCES
            ):
                raise ValueError(f"CSV row {line_number} has an invalid description-language proposal")

            try:
                content_id = UUID((record.get("content_id") or "").strip())
            except ValueError as error:
                raise ValueError(f"CSV row {line_number} has an invalid content_id") from error
            if content_id in seen_ids:
                raise ValueError(f"CSV contains duplicate actionable content_id: {content_id}")
            seen_ids.add(content_id)
            rows.append(
                LanguageProposal(
                    content_id=content_id,
                    content_type=content_type,
                    title_language=title_value,
                    description_language=description_value,
                )
            )

    return ProposalInput(rows=rows, csv_stats=stats)


def _initial_stats(csv_stats: dict[str, int], proposal_count: int, apply: bool) -> dict[str, Any]:
    return {
        "mode": "apply" if apply else "dry_run",
        **csv_stats,
        "proposal_records": proposal_count,
        "records_checked": 0,
        "records_would_update": 0,
        "records_updated": 0,
        "records_skipped": 0,
        "records_missing": 0,
        "records_out_of_scope": 0,
        "records_type_mismatch": 0,
        "records_concurrent_change": 0,
        "title_language_would_update": 0,
        "title_language_updated": 0,
        "title_language_skipped_existing": 0,
        "description_language_would_update": 0,
        "description_language_updated": 0,
        "description_language_skipped_existing": 0,
    }


def _update_statement(
    proposal: LanguageProposal,
    title_language: str | None,
    description_language: str | None,
) -> tuple[str, list[Any]]:
    assignments: list[str] = []
    conditions: list[str] = [
        "id = $1",
        "source = 'tmdb'",
        "type IN ('movie', 'series')",
    ]
    parameters: list[Any] = [proposal.content_id]

    if title_language is not None:
        parameters.append(title_language)
        assignments.append(f"title_language = ${len(parameters)}")
        conditions.append("title_language IS NULL")
    if description_language is not None:
        parameters.append(description_language)
        assignments.append(f"description_language = ${len(parameters)}")
        conditions.append("description_language IS NULL")

    statement = (
        "UPDATE public.content "
        f"SET {', '.join(assignments)} "
        f"WHERE {' AND '.join(conditions)} "
        "RETURNING id"
    )
    return statement, parameters


async def process_proposals(
    connection: Any,
    proposals: list[LanguageProposal],
    csv_stats: dict[str, int],
    *,
    apply: bool,
) -> dict[str, Any]:
    stats = _initial_stats(csv_stats, len(proposals), apply)
    if not proposals:
        return stats

    transaction_started = False
    try:
        await connection.execute("BEGIN" if apply else "BEGIN READ ONLY")
        transaction_started = True
        read_only = str(await connection.fetchval("SHOW transaction_read_only")).lower()
        expected_read_only = "off" if apply else "on"
        if read_only != expected_read_only:
            raise RuntimeError(
                f"Database transaction_read_only is {read_only}; expected {expected_read_only}"
            )

        database_rows = await connection.fetch(
            """SELECT id, source, type, title_language, description_language
               FROM public.content
               WHERE id = ANY($1::uuid[])""",
            [proposal.content_id for proposal in proposals],
        )
        current_by_id = {UUID(str(row["id"])): row for row in database_rows}
        stats["records_checked"] = len(proposals)

        for proposal in proposals:
            current = current_by_id.get(proposal.content_id)
            if current is None:
                stats["records_missing"] += 1
                stats["records_skipped"] += 1
                continue
            if current["source"] != "tmdb" or current["type"] not in {"movie", "series"}:
                stats["records_out_of_scope"] += 1
                stats["records_skipped"] += 1
                continue
            if current["type"] != proposal.content_type:
                stats["records_type_mismatch"] += 1
                stats["records_skipped"] += 1
                continue

            title_to_set = proposal.title_language if current["title_language"] is None else None
            description_to_set = (
                proposal.description_language
                if current["description_language"] is None
                else None
            )
            if proposal.title_language and title_to_set is None:
                stats["title_language_skipped_existing"] += 1
            if proposal.description_language and description_to_set is None:
                stats["description_language_skipped_existing"] += 1

            if title_to_set is None and description_to_set is None:
                stats["records_skipped"] += 1
                continue

            stats["title_language_would_update"] += int(title_to_set is not None)
            stats["description_language_would_update"] += int(description_to_set is not None)
            if not apply:
                stats["records_would_update"] += 1
                continue

            statement, parameters = _update_statement(
                proposal,
                title_to_set,
                description_to_set,
            )
            updated = await connection.fetchrow(statement, *parameters)
            if updated is None:
                stats["records_skipped"] += 1
                stats["records_concurrent_change"] += 1
                continue
            stats["records_updated"] += 1
            stats["title_language_updated"] += int(title_to_set is not None)
            stats["description_language_updated"] += int(description_to_set is not None)

        if apply:
            await connection.execute("COMMIT")
        else:
            await connection.execute("ROLLBACK")
        transaction_started = False
        return stats
    finally:
        if transaction_started:
            await connection.execute("ROLLBACK")


def project_ref_from_url(database_url: str) -> str | None:
    parsed = make_url(database_url)
    host = parsed.host or ""
    if host.endswith(".supabase.co"):
        return host.split(".", 1)[0]
    if "pooler.supabase.com" in host and parsed.username and "." in parsed.username:
        return parsed.username.split(".", 1)[1]
    return None


async def run(csv_path: Path, *, apply: bool = False) -> dict[str, Any]:
    proposal_input = load_proposals(csv_path)
    if not proposal_input.rows:
        return _initial_stats(proposal_input.csv_stats, 0, apply)

    settings = get_settings()
    if project_ref_from_url(settings.database_url) != EXPECTED_PROJECT_REF:
        raise RuntimeError("Configured database is not the expected GAAS Supabase project")
    if not settings.database_ssl_verify:
        raise RuntimeError("Database TLS certificate verification must be enabled")

    effective_url = effective_database_url(
        settings.database_url,
        settings.database_connection_mode,
    )
    parsed = make_url(effective_url)
    connect_options = engine_connect_args(effective_url)
    tls = connect_options.get("ssl")
    if (
        not isinstance(tls, ssl.SSLContext)
        or tls.verify_mode != ssl.CERT_REQUIRED
        or not tls.check_hostname
    ):
        raise RuntimeError("Verified TLS is required for the GAAS database")

    connection = await asyncpg.connect(
        host=parsed.host,
        port=parsed.port or 5432,
        user=parsed.username,
        password=parsed.password,
        database=parsed.database,
        ssl=tls,
        statement_cache_size=connect_options.get("statement_cache_size", 100),
        timeout=20,
        command_timeout=60,
    )
    try:
        return await process_proposals(
            connection,
            proposal_input.rows,
            proposal_input.csv_stats,
            apply=apply,
        )
    finally:
        await connection.close()


def arguments(argv: list[str] | None = None) -> argparse.Namespace:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--csv", type=Path, required=True, help="Language metadata CSV report.")
    parser.add_argument(
        "--apply",
        action="store_true",
        help="Apply proposals and commit the transaction; default is read-only dry-run.",
    )
    return parser.parse_args(argv)


async def async_main(args: argparse.Namespace) -> None:
    stats = await run(args.csv, apply=args.apply)
    status = "applied" if args.apply else "dry_run_complete"
    print(json.dumps({"status": status, "stats": stats}))


def main(argv: list[str] | None = None) -> None:
    asyncio.run(async_main(arguments(argv)))


if __name__ == "__main__":
    main()
