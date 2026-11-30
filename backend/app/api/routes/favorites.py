from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select, text
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import current_user
from app.config.beta import ACTIVE_STORAGE_TYPES
from app.db import get_db
from app.models.entities import Content, Profile, Watchlist
from app.schemas import ContentOut

from pydantic import BaseModel,ConfigDict
from app.discovery.catalog import catalog_cards

router = APIRouter(prefix="/favorites", tags=["favorites"])


@router.post("/{content_id}")
async def add_favorite(content_id: UUID, user: Profile = Depends(current_user), db: AsyncSession = Depends(get_db)) -> dict:
    await db.execute(text('SELECT id FROM profiles WHERE id=:user FOR UPDATE'),{'user':user.id})
    content=await db.get(Content,content_id)
    if not content or content.type not in ACTIVE_STORAGE_TYPES:raise HTTPException(404,detail={'code':'content_not_available'})
    from app.discovery.consumption import consumed_sql
    from app.discovery.store import capabilities
    consumed=bool(await db.scalar(text('SELECT EXISTS(SELECT 1 FROM ('+consumed_sql((await capabilities(db))['guided_ready'],False)+') consumed WHERE content_id=:content)'),{'user':user.id,'content':content_id}))
    stmt = insert(Watchlist).values(user_id=user.id, content_id=content_id,watched=consumed).on_conflict_do_nothing(
        constraint="watchlist_user_id_content_id_key"
    )
    inserted = (await db.execute(stmt.returning(Watchlist.id))).scalar_one_or_none() is not None
    from app.discovery import guided
    if inserted and guided.current_policy().compatibility_version=='compatibility-v2':
        active=(await db.execute(text("SELECT * FROM discovery_sessions WHERE user_id=:u AND status IN ('ACTIVE','READY') FOR UPDATE"),{'u':user.id})).mappings().all()
        for row in active:await guided.select_final(db,dict(row),advance_stability=True,history_bootstrap=True)
    await db.commit()
    return {"ok": True, "created": inserted}


@router.get("")
async def favorites(user: Profile = Depends(current_user), db: AsyncSession = Depends(get_db)):
    rows=(await db.execute(text("""SELECT owned.content_id,owned.watched,owned.decision_kind,owned.decision_version,owned.saved
      FROM (
        SELECT w.content_id,
          (COALESCE(w.watched,false) OR COALESCE(s.decision_kind IN ('watched_liked','watched_disliked'),false)) watched,
          s.decision_kind,COALESCE(s.decision_version,0) decision_version,true saved,
          COALESCE(s.updated_at,w.added_at) last_updated
        FROM watchlist w LEFT JOIN swipes s ON s.user_id=w.user_id AND s.content_id=w.content_id
        WHERE w.user_id=:user
        UNION ALL
        SELECT s.content_id,true,s.decision_kind,COALESCE(s.decision_version,0),false,s.updated_at
        FROM swipes s
        WHERE s.user_id=:user AND s.decision_kind IN ('watched_liked','watched_disliked')
          AND NOT EXISTS(SELECT 1 FROM watchlist w WHERE w.user_id=s.user_id AND w.content_id=s.content_id)
      ) owned
      ORDER BY owned.last_updated DESC,owned.content_id LIMIT 1000"""),{'user':user.id})).mappings().all()
    cards={c['id']:c for _,c in await catalog_cards(db,[r['content_id'] for r in rows],include_inactive=True)}
    return [{**cards[str(r['content_id'])],**dict(r),'content_id':str(r['content_id'])} for r in rows if str(r['content_id']) in cards]

class Watched(BaseModel):
    model_config=ConfigDict(extra='forbid')
    watched:bool

@router.put('/{content_id}/watched')
async def mark_watched(content_id:UUID,payload:Watched,user:Profile=Depends(current_user),db:AsyncSession=Depends(get_db)):
    await db.execute(text('SELECT id FROM profiles WHERE id=:user FOR UPDATE'),{'user':user.id})
    row=await db.scalar(select(Watchlist).where(Watchlist.user_id==user.id,Watchlist.content_id==content_id))
    if not row:raise HTTPException(404,detail={'code':'not_saved'})
    judged=await db.scalar(text("SELECT EXISTS(SELECT 1 FROM swipes WHERE user_id=:user AND content_id=:content AND decision_kind IN ('watched_liked','watched_disliked'))"),{'user':user.id,'content':content_id})
    if not payload.watched and judged:raise HTTPException(409,detail={'code':'judgment_preserved','message':'Un giudizio già espresso resta conservato; puoi modificarlo dalla sezione Guardati.'})
    from app.discovery.consumption import mark
    from uuid import uuid4
    return await mark(db,user.id,content_id,payload.watched,uuid4())


@router.delete("/{content_id}")
async def remove_favorite(content_id: UUID, user: Profile = Depends(current_user), db: AsyncSession = Depends(get_db)) -> dict:
    fav = await db.scalar(select(Watchlist).where(Watchlist.user_id == user.id, Watchlist.content_id == content_id))
    if fav:
        await db.delete(fav)
        await db.commit()
    return {"ok": True}
