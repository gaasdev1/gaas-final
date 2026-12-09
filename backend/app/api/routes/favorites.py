from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select, text
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import current_user
from app.config.beta import ACTIVE_STORAGE_TYPES, canonical_category
from app.db import get_db
from app.models.entities import Content, Profile, Watchlist

from pydantic import BaseModel,ConfigDict
from app.discovery.catalog import catalog_cards
from app.discovery import guided
from app.discovery.candidate_support import identity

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


def historical_match(row):
    if row['status']=='CHOSEN':
        return row['chosen_content_id']
    readiness=guided.metadata(row).get('readiness')
    if row['status']=='READY' or (row['status']=='SUPERSEDED' and isinstance(readiness,dict) and readiness.get('ready') is True):
        return next(iter(row['final_ids']), None)
    return None


async def visible_match_rows(db, user_id):
    rows=(await db.execute(text("""SELECT s.id,s.status,s.chosen_content_id,s.final_ids,s.result_kind,s.updated_at,
      c.id content_id,c.title,c.type,EXTRACT(YEAR FROM c.release_date)::int release_year
      FROM discovery_sessions s
      JOIN content c ON c.id=CASE WHEN s.status='CHOSEN' THEN s.chosen_content_id ELSE s.final_ids[1] END
      WHERE s.user_id=:user AND s.status IN ('CHOSEN','READY','SUPERSEDED')
        AND NOT EXISTS(SELECT 1 FROM decision_receipts d WHERE d.user_id=s.user_id
          AND d.session_id=s.id AND d.decision_kind='vault_hidden_match')
      ORDER BY s.updated_at DESC,s.id"""),{'user':user_id})).mappings().all()
    return [row for row in rows if historical_match(row)]


def match_history_identity(row):
    # Unknown years cannot safely identify two distinct catalog records.
    if row['release_year'] is None:
        return (row['content_id'],)
    return identity({'id':row['content_id'],'title':row['title'],'release_year':row['release_year'],
                     'content_type':canonical_category(row['type'])})


@router.get('/matches')
async def match_history(user: Profile = Depends(current_user), db: AsyncSession = Depends(get_db)):
    if not await guided.ready(db):
        return []
    grouped={}
    for row in await visible_match_rows(db,user.id):
        key=match_history_identity(row)
        previous=grouped.get(key)
        if previous is None or (row['status']=='CHOSEN' and previous['status']!='CHOSEN'):
            grouped[key]=row
    history=list(grouped.values())[:1000]
    cards={c['id']:c for _,c in await catalog_cards(db,[row['content_id'] for row in history],include_inactive=True)}
    return [{**cards[str(row['content_id'])],'match_session_id':str(row['id']),
             'match_chosen':row['status']=='CHOSEN','match_date':row['updated_at'].isoformat()}
            for row in history if str(row['content_id']) in cards]


@router.delete('/matches/{session_id}')
async def hide_match(session_id: UUID, user: Profile = Depends(current_user), db: AsyncSession = Depends(get_db)):
    await guided.require_ready(db)
    await db.execute(text('SELECT id FROM profiles WHERE id=:user FOR UPDATE'),{'user':user.id})
    row=await guided.read(db,user.id,session_id,lock=True)
    if not historical_match(row):
        raise HTTPException(404,detail={'code':'match_not_found'})
    history=await visible_match_rows(db,user.id)
    selected=next((entry for entry in history if entry['id']==session_id),None)
    if selected:
        key=match_history_identity(selected)
        group=[entry for entry in history if match_history_identity(entry)==key]
        await db.execute(text("""INSERT INTO decision_receipts(user_id,request_id,content_id,decision_kind,session_id,response)
          SELECT :user,gen_random_uuid(),entry.content_id,'vault_hidden_match',entry.session_id,'{"vault_hidden": true}'::jsonb
          FROM unnest(CAST(:contents AS uuid[]),CAST(:sessions AS uuid[])) AS entry(content_id,session_id)"""),
          {'user':user.id,'contents':[entry['content_id'] for entry in group],'sessions':[entry['id'] for entry in group]})
    await db.commit()
    return {'ok':True}


@router.delete('/{content_id}/watched')
async def remove_watched(content_id: UUID, user: Profile = Depends(current_user), db: AsyncSession = Depends(get_db)):
    from app.discovery.consumption import remove_from_watched
    return await remove_from_watched(db,user.id,content_id)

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
