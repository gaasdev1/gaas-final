from __future__ import annotations

from dataclasses import dataclass
from math import sqrt
from typing import Iterable

from app.models.entities import Content, UserTasteProfile


ACTION_WEIGHTS = {
    "left": -1.0,
    "right": 1.0,
    "superlike": 5.0,
    "watched_liked": 3.0,
    "watched_loved": 7.0,
    "watched_disliked": -4.0,
    "unseen": 0.0,
}

SUPER_LIKE_LIMIT = 2
MINIMUM_TOP3_SCORE = 70.0
REWATCH_SIGNALS = {"rewatch", "comfort", "nostalgia", "already_known", "gia visto", "gia letto"}


@dataclass(frozen=True)
class IntentProfile:
    tags: tuple[str, ...] = ()
    avoid: tuple[str, ...] = ()
    mainstream_preference: str = "mixed"
    intensity: int = 3
    allow_consumed: bool = False


@dataclass(frozen=True)
class ScoreBreakdown:
    compatibility_score: float
    confidence_score: float
    intent_match: float
    taste_match: float
    super_like_similarity: float
    quality_score: float
    diversity_score: float
    penalties: float
    matched_signals: list[str]
    ai_reason: str
    match_level: str
    eligible_for_match: bool
    already_consumed: bool
    community_signal: str


def clamp(value: float, low: float = 0.0, high: float = 100.0) -> float:
    return max(low, min(high, value))


def normalize_signal(value: str | None) -> str:
    return (value or "").strip().lower().replace("_", "-")


def unique(values: Iterable[str]) -> list[str]:
    seen: set[str] = set()
    result: list[str] = []
    for raw in values:
        value = normalize_signal(raw)
        if value and value not in seen:
            seen.add(value)
            result.append(value)
    return result


def content_signals(content: Content) -> list[str]:
    return unique([*(content.genres or []), *(content.tags or []), *(content.moods or [])])


def dominant_signals(content: Content) -> list[str]:
    return unique([*(content.genres or [])[:2], *(content.tags or [])[:3], *(content.moods or [])[:2]])


def normalized_tag_score(raw_score: float) -> float:
    return clamp(50 + raw_score * 5)


def profile_weights(profile: UserTasteProfile | None) -> dict[str, float]:
    if not profile:
        return {}
    return {normalize_signal(key): float(value) for key, value in (profile.genre_weights or {}).items() if isinstance(value, (int, float))}


def overlap_score(content_tags: list[str], target_tags: Iterable[str]) -> tuple[float, list[str]]:
    targets = set(unique(target_tags))
    if not targets:
        return 50.0, []
    matched = [tag for tag in content_tags if tag in targets or any(tag in target or target in tag for target in targets)]
    score = clamp((len(set(matched)) / max(len(targets), 1)) * 100)
    return score, matched[:5]


def taste_match(content_tags: list[str], profile: UserTasteProfile | None) -> float:
    if not content_tags:
        return 50.0
    weights = profile_weights(profile)
    if not weights:
        return 50.0
    return clamp(sum(normalized_tag_score(weights.get(tag, 0.0)) for tag in content_tags) / len(content_tags))


def cosine_from_weights(left: dict[str, float], right: dict[str, float]) -> float:
    keys = set(left).union(right)
    if not keys:
        return 0.5
    dot = sum(left.get(key, 0.0) * right.get(key, 0.0) for key in keys)
    left_norm = sqrt(sum(value * value for value in left.values()))
    right_norm = sqrt(sum(value * value for value in right.values()))
    if not left_norm or not right_norm:
        return 0.5
    return clamp(((dot / (left_norm * right_norm)) + 1) * 50)


def vector_for_content(content: Content) -> dict[str, float]:
    vector: dict[str, float] = {}
    for index, signal in enumerate(content_signals(content)):
        vector[signal] = 1.0 if index < 3 else 0.65
    return vector


def quality_score(content: Content) -> float:
    rating = float(content.rating or 0)
    popularity = clamp(float(content.popularity or 0))
    rating_score = clamp(rating * 10 if rating <= 10 else rating)
    if rating_score <= 0:
        return clamp(45 + popularity * 0.25)
    return clamp(rating_score * 0.7 + popularity * 0.3)


def diversity_score(content: Content, used_signals: set[str] | None = None) -> float:
    if not used_signals:
        return 85.0
    signals = set(dominant_signals(content))
    if not signals:
        return 70.0
    overlap = len(signals.intersection(used_signals)) / max(len(signals), 1)
    return clamp(100 - overlap * 75)


def mainstream_adjustment(content: Content, preference: str) -> float:
    preference = normalize_signal(preference)
    mainstream_score = clamp(float(content.popularity or 0))
    if preference in {"hidden-gems", "hidden_gems", "gemme nascoste"}:
        if mainstream_score > 95:
            return 20.0
        if mainstream_score > 90:
            return 15.0
        if mainstream_score > 80:
            return 10.0
    if preference in {"mainstream", "scelte popolari", "iconic"} and mainstream_score > 70:
        return -10.0
    return 0.0


def avoid_penalty(content_tags: list[str], avoid: Iterable[str]) -> float:
    avoid_tags = set(unique(avoid))
    if not avoid_tags:
        return 0.0
    hits = [tag for tag in content_tags if tag in avoid_tags]
    return min(35.0, len(hits) * 12.0)


def confidence_score(
    profile: UserTasteProfile | None,
    interaction_count: int,
    intent: IntentProfile | None,
    positive_count: int = 0,
    negative_count: int = 0,
) -> float:
    weights = profile_weights(profile)
    profiling_completeness = clamp((len([value for value in weights.values() if value != 0]) / 12) * 100)
    interaction_volume = clamp((interaction_count / 20) * 100)
    intent_clarity = clamp((len(intent.tags if intent else []) / 5) * 100)
    total = positive_count + negative_count
    if total == 0:
        historical_consistency = 50.0
    else:
        historical_consistency = clamp(abs(positive_count - negative_count) / total * 100)
    return round(
        0.30 * profiling_completeness
        + 0.30 * interaction_volume
        + 0.20 * intent_clarity
        + 0.20 * historical_consistency,
        2,
    )


def match_level(score: float, eligible: bool) -> str:
    if not eligible:
        return "NO_MATCH"
    if score >= 85:
        return "MATCH"
    if score >= 75:
        return "STRONG_SIGNAL"
    if score >= 65:
        return "COMPATIBLE"
    return "NO_MATCH"


def compatibility_score(
    content: Content,
    profile: UserTasteProfile | None,
    intent: IntentProfile | None = None,
    vault_vector: dict[str, float] | None = None,
    used_signals: set[str] | None = None,
    already_consumed: bool = False,
    interaction_count: int = 0,
    positive_count: int = 0,
    negative_count: int = 0,
) -> ScoreBreakdown:
    intent = intent or IntentProfile()
    tags = content_signals(content)
    intent_match, matched_intent = overlap_score(tags, intent.tags)
    taste = taste_match(tags, profile)
    super_like_similarity = cosine_from_weights(vector_for_content(content), vault_vector or {})
    quality = quality_score(content)
    diversity = diversity_score(content, used_signals)
    penalties = avoid_penalty(tags, intent.avoid) + mainstream_adjustment(content, intent.mainstream_preference)
    eligible = not already_consumed or intent.allow_consumed
    if not eligible:
        penalties += 100
    score = clamp(0.40 * intent_match + 0.25 * taste + 0.15 * super_like_similarity + 0.10 * quality + 0.10 * diversity - penalties)
    confidence = confidence_score(profile, interaction_count, intent, positive_count, negative_count)
    matched = unique([*matched_intent, *[tag for tag in tags if normalized_tag_score(profile_weights(profile).get(tag, 0)) >= 65]])[:5]
    lead = matched[0] if matched else (tags[0] if tags else content.content_type)
    reason = f"Compatibilita {round(score)}: mood attuale, gusto storico e segnale Vault convergono su {lead}."
    if already_consumed and not intent.allow_consumed:
        reason = "Usato solo come segnale di gusto: contenuto gia consumato o gia salvato."
    return ScoreBreakdown(
        compatibility_score=round(score, 2),
        confidence_score=confidence,
        intent_match=round(intent_match, 2),
        taste_match=round(taste, 2),
        super_like_similarity=round(super_like_similarity, 2),
        quality_score=round(quality, 2),
        diversity_score=round(diversity, 2),
        penalties=round(penalties, 2),
        matched_signals=matched,
        ai_reason=reason,
        match_level=match_level(score, eligible),
        eligible_for_match=eligible,
        already_consumed=already_consumed,
        community_signal=f"Segnale forte nei profili vicini a {lead}.",
    )


def should_trigger_match(action: str, score: float, decision_count: int) -> tuple[bool, str]:
    like_threshold = 92 if decision_count < 20 else 85
    super_threshold = 85 if decision_count < 20 else 75
    if action == "right" and score >= like_threshold:
        return True, "LIKE_MATCH"
    if action == "superlike" and score >= super_threshold:
        return True, "SUPER_LIKE_MATCH"
    return False, "NONE"


def update_profile_from_swipe(profile: UserTasteProfile, content: Content, swipe_type: str) -> dict[str, list[str]]:
    weight = ACTION_WEIGHTS.get(swipe_type, 0.0)
    if weight == 0:
        return {"added_tags": [], "removed_or_penalized_tags": []}

    bucket = dict(profile.genre_weights or {})
    added: list[str] = []
    penalized: list[str] = []
    weighted_groups = (
        (content.genres or [], 1.0),
        (content.tags or [], 0.9),
        (content.moods or [], 1.0),
        ([content.content_type], 0.75),
    )
    for values, multiplier in weighted_groups:
        for value in values:
            key = normalize_signal(value)
            if not key:
                continue
            delta = weight * multiplier
            bucket[key] = round(float(bucket.get(key, 0.0)) + delta, 3)
            if delta > 0:
                added.append(key)
            elif delta < 0:
                penalized.append(key)
    profile.genre_weights = bucket
    if content.content_type and content.content_type not in (profile.preferred_types or []) and weight > 0:
        profile.preferred_types = [*(profile.preferred_types or []), content.content_type]
    return {"added_tags": unique(added)[:8], "removed_or_penalized_tags": unique(penalized)[:8]}


def top3_selection(scored_items: list[tuple[Content, ScoreBreakdown]]) -> list[tuple[Content, ScoreBreakdown, str]]:
    eligible = [(content, score) for content, score in scored_items if score.eligible_for_match and score.compatibility_score >= MINIMUM_TOP3_SCORE]
    eligible.sort(key=lambda item: item[1].compatibility_score, reverse=True)
    if len(eligible) < 3:
        return []

    selected: list[tuple[Content, ScoreBreakdown, str]] = []
    used: set[str] = set()
    rank_types = ["perfect_match", "smart_alternative", "discovery_pick"]
    for content, score in eligible:
        signals = set(dominant_signals(content))
        if selected and len(signals.intersection(used)) / max(len(signals), 1) > 0.75:
            continue
        selected.append((content, score, rank_types[len(selected)]))
        used.update(signals)
        if len(selected) == 3:
            return selected

    for content, score in eligible:
        if any(content.id == existing.id for existing, _, _ in selected):
            continue
        selected.append((content, score, rank_types[len(selected)]))
        if len(selected) == 3:
            return selected
    return selected if len(selected) == 3 else []


def score_content(content: Content, profile: UserTasteProfile | None, embedding: list[float] | None = None) -> float:
    return compatibility_score(content, profile).compatibility_score / 100
