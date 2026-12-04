"""Read-only report of missing language metadata for TMDB catalog records."""

import argparse
import asyncio
import csv
import json
import re
import ssl
import unicodedata
from dataclasses import dataclass
from datetime import date
from html import unescape
from pathlib import Path
from typing import Any
from uuid import UUID

import httpx
import asyncpg
from lingua import LanguageDetectorBuilder
from sqlalchemy.engine import make_url

from app.config.settings import get_settings
from app.db import dispose_engine, effective_database_url, engine_connect_args
from app.services.external_clients import ExternalApiClient, TMDBHTTPError


EXPECTED_PROJECT_REF = "hufqtizjaeanunzbnptc"
LANGUAGES = {
    "it-IT": "it",
    "en-US": "en",
}
CSV_FIELDS = (
    "content_id",
    "type",
    "external_id",
    "title",
    "original_title",
    "original_language",
    "description",
    "current_title_language",
    "proposed_title_language",
    "title_language_source",
    "title_language_confidence",
    "current_description_language",
    "proposed_description_language",
    "description_language_source",
    "description_language_confidence",
    "decision",
    "reason",
)


@dataclass(frozen=True)
class Proposal:
    language: str | None
    source: str
    confidence: float | None
    reason: str


@dataclass(frozen=True)
class Detection:
    language: str | None
    confidence: float | None
    accepted: bool
    reason: str
    confident: bool = False


class ReportCache:
    def __init__(self, path: Path, *, refresh: bool = False) -> None:
        self.path = path
        if refresh or not path.exists():
            self.entries: dict[str, dict[str, Any]] = {}
            return
        data = json.loads(path.read_text(encoding="utf-8-sig"))
        if not isinstance(data, dict) or data.get("version") != 1 or not isinstance(data.get("entries"), dict):
            raise ValueError(f"Invalid TMDB cache format: {path}")
        self.entries = data["entries"]

    @staticmethod
    def key(media_type: str, external_id: str, language: str) -> str:
        return f"{media_type}:{external_id}:{language}"

    def get(self, media_type: str, external_id: str, language: str) -> dict[str, Any] | None:
        entry = self.entries.get(self.key(media_type, external_id, language))
        if entry is None:
            return None
        if not isinstance(entry, dict) or entry.get("status") not in {"ok", "not_found"}:
            raise ValueError("Invalid cached TMDB response entry")
        return entry

    def set_response(
        self,
        media_type: str,
        external_id: str,
        language: str,
        response: dict[str, Any],
    ) -> None:
        self.entries[self.key(media_type, external_id, language)] = {
            "status": "ok",
            "response": response,
        }

    def set_not_found(self, media_type: str, external_id: str, language: str) -> None:
        self.entries[self.key(media_type, external_id, language)] = {"status": "not_found"}

    def save(self) -> None:
        self.path.parent.mkdir(parents=True, exist_ok=True)
        temporary = self.path.with_suffix(self.path.suffix + ".tmp")
        temporary.write_text(
            json.dumps({"version": 1, "entries": self.entries}, ensure_ascii=False),
            encoding="utf-8",
        )
        temporary.replace(self.path)


def project_ref_from_url(database_url: str) -> str | None:
    parsed = make_url(database_url)
    host = parsed.host or ""
    if host.endswith(".supabase.co"):
        return host.split(".", 1)[0]
    if "pooler.supabase.com" in host and parsed.username and "." in parsed.username:
        return parsed.username.split(".", 1)[1]
    return None


async def read_candidates(database_url: str, limit: int) -> list[dict[str, Any]]:
    if limit < 1:
        raise ValueError("limit must be positive")
    effective_url = effective_database_url(
        database_url,
        get_settings().database_connection_mode,
    )
    parsed = make_url(effective_url)
    options = engine_connect_args(effective_url)
    tls = options.get("ssl")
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
        statement_cache_size=options.get("statement_cache_size", 100),
        timeout=20,
        command_timeout=60,
    )
    transaction_started = False
    try:
        await connection.execute("BEGIN READ ONLY")
        transaction_started = True
        read_only = await connection.fetchval("SHOW transaction_read_only")
        if str(read_only).lower() != "on":
            raise RuntimeError("Database transaction is not read-only")
        rows = await connection.fetch(
            """SELECT id, type, external_id, title, original_title, original_language,
                      description, title_language, description_language
               FROM public.content
               WHERE source = 'tmdb'
                 AND type IN ('movie', 'series', 'tv')
                 AND (title_language IS NULL OR description_language IS NULL)
               ORDER BY type, external_id, id
               LIMIT $1""",
            limit,
        )
        return [
            {
                **dict(row),
                "id": str(row["id"]) if isinstance(row["id"], UUID) else row["id"],
                "external_id": str(row["external_id"]),
            }
            for row in rows
        ]
    finally:
        if transaction_started:
            await connection.execute("ROLLBACK")
        await connection.close()


def clean_text(value: Any) -> str | None:
    if not isinstance(value, str):
        return None
    cleaned = unescape(re.sub(r"<[^<]+?>", "", value)).strip()
    return cleaned or None


def normalize_title(value: str) -> str:
    value = unicodedata.normalize("NFKC", value).casefold()
    return " ".join(re.sub(r"[^\w]+", " ", value, flags=re.UNICODE).split())


def normalize_description(value: str) -> str:
    value = unicodedata.normalize("NFKC", value).casefold()
    return " ".join(value.split())


def _alpha_count(value: str) -> int:
    return sum(character.isalpha() for character in value)


def _iso_code(language: Any) -> str | None:
    iso_code = getattr(language, "iso_code_639_1", None)
    value = getattr(iso_code, "value", None)
    if isinstance(value, str):
        return value.lower()
    name = getattr(iso_code, "name", None)
    return name.lower() if isinstance(name, str) else None


def detect_language(
    value: str | None,
    detector: Any,
    *,
    minimum_characters: int = 80,
    minimum_confidence: float = 0.85,
    minimum_margin: float = 0.15,
) -> Detection:
    value = clean_text(value)
    if not value:
        return Detection(None, None, False, "text_missing")
    if _alpha_count(value) < minimum_characters:
        return Detection(None, None, False, "text_too_short")

    scores = detector.compute_language_confidence_values(value)
    if not scores:
        return Detection(None, None, False, "detector_no_result")
    ranked = sorted(scores, key=lambda score: score.value, reverse=True)
    top = ranked[0]
    top_code = _iso_code(top.language)
    confidence = float(top.value)
    runner_up = float(ranked[1].value) if len(ranked) > 1 else 0.0
    if top_code not in {"it", "en"}:
        confident = (
            top_code is not None
            and confidence >= minimum_confidence
            and confidence - runner_up >= minimum_margin
        )
        return Detection(
            top_code,
            confidence,
            False,
            "detected_language_not_supported",
            confident,
        )
    if confidence < minimum_confidence:
        return Detection(top_code, confidence, False, "confidence_below_threshold")
    if confidence - runner_up < minimum_margin:
        return Detection(top_code, confidence, False, "language_ambiguous")
    return Detection(
        LANGUAGES["it-IT"] if top_code == "it" else LANGUAGES["en-US"],
        confidence,
        True,
        "detected",
        True,
    )


def _localized_title(details: dict[str, Any] | None, media_type: str) -> str | None:
    if not details:
        return None
    return clean_text(details.get("title" if media_type == "movie" else "name"))


def propose_title_language(
    title: str | None,
    media_type: str,
    italian_details: dict[str, Any] | None,
    english_details: dict[str, Any] | None,
    detector: Any,
) -> Proposal:
    title = clean_text(title)
    italian_title = _localized_title(italian_details, media_type)
    english_title = _localized_title(english_details, media_type)
    if not title:
        return Proposal(None, "not_recoverable", None, "database_title_missing")
    if not italian_title or not english_title:
        return Proposal(None, "ambiguous", None, "both_localized_titles_required")

    italian_key = normalize_title(italian_title)
    english_key = normalize_title(english_title)
    database_key = normalize_title(title)
    if not italian_key or not english_key or italian_key == english_key:
        return Proposal(None, "ambiguous", None, "localized_titles_not_distinguishable")

    matches = {
        "it": database_key == italian_key,
        "en": database_key == english_key,
    }
    if matches["it"] == matches["en"]:
        reason = "no_unique_localized_title_match"
        if not matches["it"] and _alpha_count(title) >= 2:
            reason += "; possible international title or transliteration"
        return Proposal(None, "ambiguous", None, reason)

    language = "it-IT" if matches["it"] else "en-US"
    detection = detect_language(
        title,
        detector,
        minimum_characters=35,
        minimum_confidence=0.90,
        minimum_margin=0.20,
    )
    if detection.confident and detection.language != language[:2]:
        return Proposal(None, "ambiguous", detection.confidence, "localized_title_conflicts_with_detector")
    source = "tmdb_localized_match"
    confidence = 1.0
    reason = f"unique_match_to_{language}_localized_title"
    if detection.accepted:
        source += "+language_detector"
        confidence = min(confidence, detection.confidence or confidence)
        reason += "; detector_supports_match"
    return Proposal(language, source, confidence, reason)


def _localized_overview(details: dict[str, Any] | None) -> str | None:
    return clean_text(details.get("overview")) if details else None


def propose_description_language(
    description: str | None,
    italian_details: dict[str, Any] | None,
    english_details: dict[str, Any] | None,
    detector: Any,
    *,
    minimum_characters: int = 80,
    minimum_confidence: float = 0.85,
    minimum_margin: float = 0.15,
) -> Proposal:
    description = clean_text(description)
    if not description:
        return Proposal(None, "not_recoverable", None, "database_description_missing")

    description_key = normalize_description(description)
    localized = {
        "it-IT": _localized_overview(italian_details),
        "en-US": _localized_overview(english_details),
    }
    matches = {
        language: bool(value) and normalize_description(value) == description_key
        for language, value in localized.items()
    }
    if matches["it-IT"] != matches["en-US"]:
        language = "it-IT" if matches["it-IT"] else "en-US"
        other_language = "en-US" if language == "it-IT" else "it-IT"
        other_value = localized[other_language]
        matched_value = localized[language]
        if other_value and normalize_description(other_value) != normalize_description(matched_value or ""):
            detection = detect_language(
                description,
                detector,
                minimum_characters=minimum_characters,
                minimum_confidence=minimum_confidence,
                minimum_margin=minimum_margin,
            )
            if detection.confident and detection.language != language[:2]:
                return Proposal(None, "ambiguous", detection.confidence, "localized_overview_conflicts_with_detector")
            source = "tmdb_localized_match"
            confidence = 1.0
            reason = f"exact_match_to_{language}_localized_overview"
            if detection.accepted:
                source += "+language_detector"
                confidence = min(confidence, detection.confidence or confidence)
                reason += "; detector_supports_match"
            return Proposal(language, source, confidence, reason)

    detection = detect_language(
        description,
        detector,
        minimum_characters=minimum_characters,
        minimum_confidence=minimum_confidence,
        minimum_margin=minimum_margin,
    )
    if detection.accepted:
        language = "it-IT" if detection.language == "it" else "en-US"
        return Proposal(language, "language_detector", detection.confidence, "detector_confident_and_unambiguous")
    if detection.reason == "detected_language_not_supported":
        return Proposal(None, "language_detector", detection.confidence, "detected_language_not_supported")
    return Proposal(None, "ambiguous", detection.confidence, detection.reason)


async def fetch_details(
    api: ExternalApiClient,
    client: httpx.AsyncClient,
    cache: ReportCache,
    media_type: str,
    external_id: str,
    language: str,
) -> tuple[dict[str, Any] | None, bool, str | None]:
    cached = cache.get(media_type, external_id, language)
    if cached is not None:
        if cached["status"] == "not_found":
            return None, True, "tmdb_not_found"
        response = cached.get("response")
        if not isinstance(response, dict) or str(response.get("id")) != external_id:
            raise ValueError("Cached TMDB identity mismatch")
        return response, True, None

    endpoint = "movie" if media_type == "movie" else "tv"
    try:
        response = await api.tmdb_get(
            f"{endpoint}/{external_id}",
            {"language": language},
            client,
        )
    except TMDBHTTPError as error:
        if error.status_code == 404:
            cache.set_not_found(media_type, external_id, language)
            return None, False, "tmdb_not_found"
        return None, False, f"tmdb_http_{error.status_code}"
    except (httpx.RequestError, RuntimeError, ValueError):
        return None, False, "tmdb_request_or_response_error"

    if not isinstance(response, dict):
        return None, False, "tmdb_invalid_response"
    if str(response.get("id")) != external_id:
        return None, False, "tmdb_identity_mismatch"
    cache.set_response(media_type, external_id, language, response)
    return response, False, None


def _field_proposal(
    current: str | None,
    proposed: Proposal,
) -> tuple[str | None, str, float | None, str]:
    if current is not None:
        return None, "already_present", None, "existing_value_preserved"
    return proposed.language, proposed.source, proposed.confidence, proposed.reason


def analyze_record(
    record: dict[str, Any],
    italian_details: dict[str, Any] | None,
    english_details: dict[str, Any] | None,
    detector: Any,
    errors: list[str],
    *,
    minimum_description_characters: int = 80,
    confidence_threshold: float = 0.85,
    confidence_margin: float = 0.15,
) -> dict[str, Any]:
    media_type = "movie" if record["type"] == "movie" else "series"
    title_result = (
        propose_title_language(record["title"], media_type, italian_details, english_details, detector)
        if record["title_language"] is None
        else Proposal(None, "already_present", None, "existing_value_preserved")
    )
    description_result = (
        propose_description_language(
            record["description"],
            italian_details,
            english_details,
            detector,
            minimum_characters=minimum_description_characters,
            minimum_confidence=confidence_threshold,
            minimum_margin=confidence_margin,
        )
        if record["description_language"] is None
        else Proposal(None, "already_present", None, "existing_value_preserved")
    )
    title_fields = _field_proposal(record["title_language"], title_result)
    description_fields = _field_proposal(record["description_language"], description_result)
    proposals = sum(field[0] is not None for field in (title_fields, description_fields))
    ambiguous = any(field[1] == "ambiguous" for field in (title_fields, description_fields))
    unavailable = any(field[1] == "not_recoverable" for field in (title_fields, description_fields))
    has_hard_error = any(not error.endswith(":tmdb_not_found") for error in errors)
    if has_hard_error and proposals:
        decision = "partial_proposal_with_error"
    elif has_hard_error:
        decision = "error"
    elif proposals and (ambiguous or unavailable):
        decision = "partial_proposal"
    elif proposals:
        decision = "proposal"
    elif ambiguous:
        decision = "ambiguous"
    else:
        decision = "not_recoverable"

    reasons = [title_fields[3], description_fields[3], *errors]
    return {
        "content_id": str(record["id"]),
        "type": record["type"],
        "external_id": record["external_id"],
        "title": record["title"],
        "original_title": record["original_title"],
        "original_language": record["original_language"],
        "description": record["description"],
        "current_title_language": record["title_language"],
        "proposed_title_language": title_fields[0],
        "title_language_source": title_fields[1],
        "title_language_confidence": title_fields[2],
        "current_description_language": record["description_language"],
        "proposed_description_language": description_fields[0],
        "description_language_source": description_fields[1],
        "description_language_confidence": description_fields[2],
        "decision": decision,
        "reason": "; ".join(reason for reason in reasons if reason),
    }


def build_detector() -> Any:
    return LanguageDetectorBuilder.from_all_languages().build()


def arguments(argv: list[str] | None = None) -> argparse.Namespace:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--report",
        type=Path,
        default=Path(f"tmdb-language-metadata-{date.today().isoformat()}.csv"),
        help="Local CSV output path (database remains read-only).",
    )
    parser.add_argument(
        "--cache",
        type=Path,
        default=Path("tmdb-language-metadata-cache.json"),
        help="Local JSON cache for successful TMDB detail responses.",
    )
    parser.add_argument(
        "--refresh-cache",
        action="store_true",
        help="Ignore existing cached TMDB responses and fetch fresh details.",
    )
    parser.add_argument(
        "--limit",
        type=int,
        default=50,
        help="Maximum number of database records to select and analyze.",
    )
    parser.add_argument("--max-requests", type=int, default=6000)
    parser.add_argument(
        "--confidence-threshold",
        type=float,
        default=0.85,
        help="Minimum Lingua confidence for description language proposals.",
    )
    parser.add_argument(
        "--confidence-margin",
        type=float,
        default=0.15,
        help="Minimum confidence gap over the runner-up language.",
    )
    parser.add_argument(
        "--minimum-description-characters",
        type=int,
        default=80,
        help="Minimum alphabetic characters required for detector proposals.",
    )
    args = parser.parse_args(argv)
    if args.limit < 1:
        parser.error("--limit must be positive")
    if args.max_requests < 1:
        parser.error("--max-requests must be positive")
    if not 0 < args.confidence_threshold <= 1:
        parser.error("--confidence-threshold must be in (0, 1]")
    if not 0 <= args.confidence_margin <= 1:
        parser.error("--confidence-margin must be in [0, 1]")
    if args.minimum_description_characters < 1:
        parser.error("--minimum-description-characters must be positive")
    return args


async def run(args: argparse.Namespace) -> dict[str, int]:
    settings = get_settings()
    if project_ref_from_url(settings.database_url) != EXPECTED_PROJECT_REF:
        raise RuntimeError("Configured database is not the expected GAAS Supabase project")
    if not settings.database_ssl_verify:
        raise RuntimeError("Database TLS certificate verification must be enabled")
    if args.report.exists():
        raise FileExistsError(f"Report already exists; choose another path: {args.report}")
    if args.report.resolve() == args.cache.resolve():
        raise ValueError("Report and cache paths must be different")

    cache = ReportCache(args.cache, refresh=args.refresh_cache)
    rows = await read_candidates(settings.database_url, args.limit)
    detector = build_detector()
    api = ExternalApiClient()
    api.tmdb_request_limit = args.max_requests
    results: list[dict[str, Any]] = []
    stats = {
        "records_selected": len(rows),
        "analyzed": 0,
        "title_proposals": 0,
        "description_proposals": 0,
        "ambiguous": 0,
        "not_recoverable": 0,
        "not_found": 0,
        "errors": 0,
        "cache_hits": 0,
    }

    async with httpx.AsyncClient(timeout=15, follow_redirects=False) as client:
        for record in rows:
            media_type = "movie" if record["type"] == "movie" else "tv"
            localized: dict[str, dict[str, Any] | None] = {}
            errors: list[str] = []
            for language in ("it-IT", "en-US"):
                details, cache_hit, error = await fetch_details(
                    api, client, cache, media_type, record["external_id"], language
                )
                localized[language] = details
                stats["cache_hits"] += int(cache_hit)
                if error:
                    errors.append(f"{language}:{error}")

            report_row = analyze_record(
                record,
                localized["it-IT"],
                localized["en-US"],
                detector,
                errors,
                minimum_description_characters=args.minimum_description_characters,
                confidence_threshold=args.confidence_threshold,
                confidence_margin=args.confidence_margin,
            )
            results.append(report_row)
            stats["analyzed"] += 1
            stats["title_proposals"] += int(report_row["proposed_title_language"] is not None)
            stats["description_proposals"] += int(report_row["proposed_description_language"] is not None)
            stats["ambiguous"] += int(
                report_row["title_language_source"] == "ambiguous"
                or report_row["description_language_source"] == "ambiguous"
            )
            stats["not_recoverable"] += int(report_row["decision"] == "not_recoverable")
            stats["not_found"] += int(any(error.endswith(":tmdb_not_found") for error in errors))
            stats["errors"] += int(any(not error.endswith(":tmdb_not_found") for error in errors))

    cache.save()
    args.report.parent.mkdir(parents=True, exist_ok=True)
    with args.report.open("w", encoding="utf-8-sig", newline="") as output:
        writer = csv.DictWriter(output, fieldnames=CSV_FIELDS, extrasaction="ignore")
        writer.writeheader()
        writer.writerows(results)
    stats["tmdb_requests"] = api.tmdb_requests
    stats["records_processed"] = stats["analyzed"]
    stats["rows_with_proposals"] = sum(
        row["proposed_title_language"] is not None
        or row["proposed_description_language"] is not None
        for row in results
    )
    return stats


async def async_main(args: argparse.Namespace) -> None:
    try:
        stats = await run(args)
        print(json.dumps({"status": "read_only_complete", "report": str(args.report), "stats": stats}))
    finally:
        await dispose_engine()


def main(argv: list[str] | None = None) -> None:
    asyncio.run(async_main(arguments(argv)))


if __name__ == "__main__":
    main()
