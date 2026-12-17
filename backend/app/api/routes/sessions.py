from uuid import UUID
from fastapi import APIRouter,Depends,HTTPException,Query
from pydantic import BaseModel,ConfigDict,Field
from sqlalchemy import text
from app.api.deps import current_user,verified_user_id
from app.db import get_db
from app.config.beta import require_beta_category,canonical_category
from app.models.entities import Profile
from app.discovery import guided,store

router=APIRouter(prefix='/sessions',tags=['sessions'])
class Start(BaseModel):
    model_config=ConfigDict(extra='forbid')
    category:str
    feed_revision:int=Field(ge=0)
    target_decisions:int|None=Field(default=None,ge=1,le=1000) # accepted for old clients; never a stopping rule
class Choice(BaseModel):
    model_config=ConfigDict(extra='forbid')
    content_id:UUID

@router.post('')
async def create_session(payload:Start,user:Profile=Depends(current_user),db=Depends(get_db)):
    require_beta_category(payload.category);category=canonical_category(payload.category)
    previous=await store.state(db,user.id)
    if previous['intent']['category']!=category:raise HTTPException(409,detail={'code':'stale_feed'})
    return await guided.start(db,user.id,payload.feed_revision)

@router.get('/active')
async def active_session(category:str=Query(min_length=2),user:Profile=Depends(current_user),db=Depends(get_db)):
    require_beta_category(category);category=canonical_category(category);await guided.require_ready(db)
    row=(await db.execute(text("SELECT * FROM discovery_sessions WHERE user_id=:user AND category=:category ORDER BY created_at DESC LIMIT 1"),{'user':user.id,'category':category})).mappings().first()
    if not row:raise HTTPException(404,detail={'code':'session_not_found'})
    return await guided.public(db,dict(row))

@router.get('/{session_id}')
async def get_session(session_id:UUID,user_id:UUID=Depends(verified_user_id),db=Depends(get_db)):
    await db.execute(text('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY'))
    await guided.require_ready(db);return await guided.public(db,await guided.read(db,user_id,session_id,snapshot=True),release_read=True)

@router.post('/{session_id}/finish')
async def finish(session_id:UUID,user:Profile=Depends(current_user),db=Depends(get_db)):
    return await guided.finish(db,user.id,session_id)

@router.post('/{session_id}/choose')
async def choose(session_id:UUID,payload:Choice,user:Profile=Depends(current_user),db=Depends(get_db)):
    return await guided.finish(db,user.id,session_id,payload.content_id)

@router.post('/{session_id}/abandon')
async def abandon(session_id:UUID,user:Profile=Depends(current_user),db=Depends(get_db)):
    await guided.require_ready(db)
    await db.execute(text('SELECT id FROM profiles WHERE id=:user FOR UPDATE'),{'user':user.id})
    row=await guided.read(db,user.id,session_id,lock=True)
    if row['status']=='ACTIVE':await db.execute(text("UPDATE discovery_sessions SET status='ABANDONED',updated_at=now() WHERE user_id=:user AND id=:id"),{'user':user.id,'id':session_id})
    result=await guided.public(db,await guided.read(db,user.id,session_id));await db.commit();return result
