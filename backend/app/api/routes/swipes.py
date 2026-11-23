from datetime import date
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException,Query
from sqlalchemy import func, select,text
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import current_user
from app.db import get_db
from app.models.entities import Content, Profile, Swipe, UserPreference, Watchlist
from app.recommendation.engine import (
    SUPER_LIKE_LIMIT,
    IntentProfile,
    compatibility_score,
    should_trigger_match,
    update_profile_from_swipe,
    vector_for_content,
)
from app.schemas import SwipeIn, SwipeOut
from app.discovery.decisions import save_decision,KINDS
from app.discovery.store import schema_ready

router = APIRouter(prefix="/swipes", tags=["swipes"])


@router.get('/requests/{request_id}')
async def receipt(request_id:UUID,user:Profile=Depends(current_user),db:AsyncSession=Depends(get_db)):
    from app.discovery.guided import require_ready
    await require_ready(db)
    row=await db.scalar(text('SELECT response FROM decision_receipts WHERE user_id=:user AND request_id=:request'),{'user':user.id,'request':request_id})
    if row is None:raise HTTPException(404,detail={'code':'receipt_not_found'})
    row=dict(row)
    from app.discovery.quota import used as super_used
    quota=await super_used(db,user.id)
    row['remaining_super_likes']=max(0,2-quota)
    if row.get('guided_session'):
        from app.discovery import guided
        row['guided_session']=await guided.public(db,await guided.read(db,user.id,UUID(row['guided_session']['id'])))
    return row


@router.get('')
async def decisions(content_id:UUID|None=None,user:Profile=Depends(current_user),db:AsyncSession=Depends(get_db)):
    from app.discovery.store import require_ready
    await require_ready(db)
    rows=(await db.execute(text('''SELECT s.content_id,c.title,s.decision_kind,s.decision_version FROM swipes s JOIN content c ON c.id=s.content_id
      WHERE s.user_id=:user AND (CAST(:content AS uuid) IS NULL OR s.content_id=:content) ORDER BY s.updated_at DESC LIMIT 100'''),{'user':user.id,'content':content_id})).mappings().all()
    return [dict(row) for row in rows]


def swipe_action(value: str) -> str:
    return {"right": "like", "superlike": "like", "left": "dislike", "unseen": "not_interested"}.get(value, "not_interested")


async def super_likes_today(db: AsyncSession, user_id) -> int:
    return (
        await db.scalar(
            select(func.count())
            .select_from(Watchlist)
            .where(Watchlist.user_id == user_id, func.date(Watchlist.added_at) == date.today())
        )
        or 0
    )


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


from pydantic import BaseModel,ConfigDict
class ConsumptionIn(BaseModel):
    model_config=ConfigDict(extra='forbid')
    content_id:UUID
    consumed:bool
    request_id:UUID

@router.post('/consumption')
async def consumption(payload:ConsumptionIn,user:Profile=Depends(current_user),db:AsyncSession=Depends(get_db)):
    from app.discovery.consumption import mark
    return await mark(db,user.id,payload.content_id,payload.consumed,payload.request_id)

@router.post("", response_model=SwipeOut)
async def swipe(payload: SwipeIn, user: Profile = Depends(current_user), db: AsyncSession = Depends(get_db)) -> SwipeOut:
    if payload.swipe_type=='unseen' and not payload.decision_kind:raise HTTPException(422,detail={'code':'use_consumption_axis','message':'Non ancora visto non è uno scarto. Usa lo stato di visione separato.'})
    if await schema_ready(db):
        return SwipeOut(**(await save_decision(db,user.id,payload.content_id,payload.decision_kind or KINDS[payload.swipe_type],payload.request_id,payload.expected_version,payload.session_id,payload.expected_catalog_updated_at)))
    content = await db.get(Content, payload.content_id)
    if not content:
        raise HTTPException(status_code=404, detail="Content not found")

    preferences = await db.scalar(select(UserPreference).where(UserPreference.user_id == user.id))
    if not preferences:
        preferences = UserPreference(user_id=user.id, preferred_types=[])
        db.add(preferences)

    decision_count = await db.scalar(select(func.count()).select_from(Swipe).where(Swipe.user_id == user.id)) or 0
    positive_count = await db.scalar(select(func.count()).select_from(Swipe).where(Swipe.user_id == user.id, Swipe.action == "like")) or 0
    negative_count = await db.scalar(select(func.count()).select_from(Swipe).where(Swipe.user_id == user.id, Swipe.action == "dislike")) or 0
    score = compatibility_score(
        content,
        preferences,
        IntentProfile(),
        vault_vector=await vault_vector_for_user(db, user.id),
        interaction_count=decision_count,
        positive_count=positive_count,
        negative_count=negative_count,
    )
    trigger, match_type = should_trigger_match(payload.swipe_type, score.compatibility_score, decision_count)

    profile_update = {"added_tags": [], "removed_or_penalized_tags": []}
    vault_updated = False
    interaction_saved = True

    if payload.swipe_type == "unseen":
        interaction_saved = False
    else:
        action = swipe_action(payload.swipe_type)
        stmt = insert(Swipe).values(user_id=user.id, content_id=content.id, action=action)
        stmt = stmt.on_conflict_do_update(
            constraint="swipes_user_id_content_id_key",
            set_={"action": action},
        )
        await db.execute(stmt)
        # Legacy interest actions are not ratings of consumed content.

    used_super_likes = await super_likes_today(db, user.id)
    if payload.swipe_type == "superlike" and used_super_likes < SUPER_LIKE_LIMIT:
        favorite = insert(Watchlist).values(user_id=user.id, content_id=content.id)
        favorite = favorite.on_conflict_do_nothing(constraint="watchlist_user_id_content_id_key")
        await db.execute(favorite)
        vault_updated = True
        used_super_likes += 1

    await db.commit()
    return SwipeOut(
        interaction_saved=interaction_saved,
        taste_updated=False,
        compatibility_score=score.compatibility_score,
        should_trigger_match=trigger,
        match_type=match_type,
        vault_updated=vault_updated,
        remaining_super_likes=max(0, SUPER_LIKE_LIMIT - used_super_likes),
        profile_update=profile_update,
    )
