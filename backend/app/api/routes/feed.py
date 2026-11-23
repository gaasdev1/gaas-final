from fastapi import APIRouter, Depends, Query
from sqlalchemy import desc, func, not_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import current_user
from app.config.beta import ACTIVE_STORAGE_TYPES, require_beta_category, storage_types
from app.db import get_db
from app.models.entities import Content, Profile, Swipe, UserPreference, Watchlist
from app.recommendation.engine import IntentProfile, compatibility_score, content_signals, vector_for_content
from app.schemas import ContentOut

router = APIRouter(tags=["feed"])


def parse_tags(value: str | None) -> tuple[str, ...]:
    if not value:
        return ()
    return tuple(tag.strip().lower() for tag in value.split(",") if tag.strip())


def content_response(content: Content, score) -> dict:
    base = ContentOut.model_validate(content).model_dump()
    base.update(
        {
            "ai_reason": score.ai_reason,
            "compatibility_score": score.compatibility_score,
            "confidence_score": score.confidence_score,
            "match_level": score.match_level,
            "already_consumed": score.already_consumed,
            "eligible_for_match": score.eligible_for_match,
            "mood_tags": score.matched_signals or content_signals(content)[:4],
            "community_signal": score.community_signal,
        }
    )
    return base


async def vault_vector_for_user(db: AsyncSession, user_id) -> dict[str, float]:
    rows = (
        await db.scalars(
            select(Content)
            .join(Watchlist, Watchlist.content_id == Content.id)
            .where(Watchlist.user_id == user_id)
            .limit(50)
        )
    ).all()
    vector: dict[str, float] = {}
    for content in rows:
        for signal, weight in vector_for_content(content).items():
            vector[signal] = round(vector.get(signal, 0.0) + weight, 3)
    return vector


@router.get("/feed", response_model=list[ContentOut])
async def feed(
    category: str | None = Query(default=None),
    boost_tags: str | None = Query(default=None),
    exclude_tags: str | None = Query(default=None),
    mainstream_level: str = Query(default="mixed"),
    user: Profile = Depends(current_user),
    db: AsyncSession = Depends(get_db),
) -> list[dict]:
    require_beta_category(category)
    swiped = select(Swipe.content_id).where(Swipe.user_id == user.id)
    vaulted = select(Watchlist.content_id).where(Watchlist.user_id == user.id)
    query = (
        select(Content)
        .where(
            Content.type.in_(ACTIVE_STORAGE_TYPES),
            not_(Content.id.in_(swiped)),
            not_(Content.id.in_(vaulted)),
            Content.cover_url.is_not(None),
        )
        .order_by(desc(Content.popularity_score))
        .limit(120)
    )
    if category:
        query = query.where(Content.type.in_(storage_types(category)))

    profile = await db.scalar(select(UserPreference).where(UserPreference.user_id == user.id))
    interaction_count = await db.scalar(select(func.count()).select_from(Swipe).where(Swipe.user_id == user.id)) or 0
    positive_count = await db.scalar(select(func.count()).select_from(Swipe).where(Swipe.user_id == user.id, Swipe.action == "like")) or 0
    negative_count = await db.scalar(select(func.count()).select_from(Swipe).where(Swipe.user_id == user.id, Swipe.action == "dislike")) or 0
    intent = IntentProfile(
        tags=parse_tags(boost_tags),
        avoid=parse_tags(exclude_tags),
        mainstream_preference=mainstream_level,
        allow_consumed=bool(set(parse_tags(boost_tags)).intersection({"rewatch", "comfort", "nostalgia", "already-known"})),
    )
    vault_vector = await vault_vector_for_user(db, user.id)
    rows = (await db.scalars(query)).all()
    scored = [
        (
            content,
            compatibility_score(
                content,
                profile,
                intent,
                vault_vector=vault_vector,
                interaction_count=interaction_count,
                positive_count=positive_count,
                negative_count=negative_count,
            ),
        )
        for content in rows
    ]
    scored.sort(key=lambda item: item[1].compatibility_score, reverse=True)
    return [content_response(content, score) for content, score in scored[:20]]


@router.get("/feed/next", response_model=ContentOut | None)
async def feed_next(user: Profile = Depends(current_user), db: AsyncSession = Depends(get_db)) -> dict | None:
    items = await feed(None, None, None, "mixed", user, db)
    return items[0] if items else None
