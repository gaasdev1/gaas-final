"""Durable single flight. No connection or transaction spans model execution.

An expired operation is quarantined, never automatically taken over. The same
request ID is terminal even after failure/abandonment: it cannot buy another call.
"""
import asyncio,hashlib,json
from uuid import uuid4
from dataclasses import dataclass
from fastapi import HTTPException
from sqlalchemy import text
from sqlalchemy.ext.asyncio import async_sessionmaker

@dataclass
class Operation:
    owner: object
    request_id: object
    response: dict|None=None
    model_started: bool=False

async def ensure_ready(db):
    if not await db.scalar(text("SELECT to_regclass('public.discovery_chat_operations') IS NOT NULL")):
        raise HTTPException(503,detail={'code':'chat_migration_required'})

def payload_digest(payload):
    body=payload.model_dump(mode='json',exclude={'request_id'})
    # Preserve hashes of requests saved before optional focus fields existed.
    for field in ('focus','resolve_focus_request_id'):
        if body.get(field) is None:body.pop(field,None)
    return hashlib.sha256(json.dumps(body,sort_keys=True).encode()).hexdigest()

async def claim(db,owner,payload,current_version):
    key=payload.request_id or uuid4()
    digest=payload_digest(payload)
    # One statement preserves replay-before-version validation. A concurrent
    # conflicting insert can be invisible to this statement's MVCC snapshot;
    # the empty-result branch below still performs the fresh busy lookup.
    from sqlalchemy.exc import DBAPIError
    try:
        prior=(await db.execute(text("""WITH prior AS MATERIALIZED (
          SELECT * FROM discovery_chat_operations WHERE user_id=:u AND request_id=:r),
          inserted AS (
            INSERT INTO discovery_chat_operations(user_id,request_id,payload_hash,base_version,status,deadline)
            SELECT :u,:r,:hash,CAST(:version AS bigint),'RUNNING',clock_timestamp()+interval '90 seconds'
            WHERE CAST(:version AS bigint)=CAST(:current AS bigint) AND NOT EXISTS(SELECT 1 FROM prior)
            ON CONFLICT DO NOTHING RETURNING *)
          SELECT prior.*,false claimed FROM prior
          UNION ALL SELECT inserted.*,true claimed FROM inserted"""),
          {'u':owner,'r':key,'hash':digest,'version':payload.version,'current':current_version})).mappings().first()
    except DBAPIError as error:
        if getattr(error.orig,'sqlstate',None)=='42P01':
            raise HTTPException(503,detail={'code':'chat_migration_required'}) from None
        raise
    if prior and not prior['claimed']:
        if prior['payload_hash']!=digest:raise HTTPException(409,detail={'code':'chat_request_reused'})
        if prior['status']=='COMPLETED':
            await db.rollback();return Operation(owner,key,prior['response'])
        raise HTTPException(409,detail={'code':'chat_busy' if prior['status'] in ('RUNNING','UNCERTAIN') else 'chat_operation_closed','request_id':str(key)})
    if payload.version!=current_version:raise HTTPException(409,detail={'code':'stale_discovery'})
    if prior is None:
        active=await db.scalar(text("SELECT request_id FROM discovery_chat_operations WHERE user_id=:u AND status IN ('RUNNING','UNCERTAIN')"),{'u':owner})
        raise HTTPException(409,detail={'code':'chat_busy','request_id':str(active or key)})
    await db.commit()
    return Operation(owner,key)

async def before_model(db,operation):
    allowed=await db.scalar(text("""SELECT request_id FROM discovery_chat_operations
      WHERE user_id=:u AND request_id=:r AND status='RUNNING'
      AND deadline>clock_timestamp()+interval '40 seconds'"""),{'u':operation.owner,'r':operation.request_id})
    if allowed is None:raise HTTPException(409,detail={'code':'chat_operation_closed'})
    await db.rollback()  # preparation only; claim was committed separately
    from app.discovery.timing import timings
    record=timings.get()
    if record is not None:record['model_db_released']=int(not db.in_transaction())
    operation.model_started=True

async def before_apply(db,operation):
    # Lock the fence before writing state. Released/expired work cannot commit.
    found=await db.scalar(text("""SELECT request_id FROM discovery_chat_operations
      WHERE user_id=:u AND request_id=:r AND status='RUNNING'
      AND deadline>clock_timestamp() FOR UPDATE"""),{'u':operation.owner,'r':operation.request_id})
    if found is None:raise HTTPException(409,detail={'code':'chat_operation_closed'})

async def complete(db,operation,response):
    result=await db.execute(text("""UPDATE discovery_chat_operations SET status='COMPLETED',
      response=CAST(:response AS jsonb),finished_at=clock_timestamp()
      WHERE user_id=:u AND request_id=:r AND status='RUNNING'"""),
      {'u':operation.owner,'r':operation.request_id,'response':json.dumps(response,default=str)})
    if result.rowcount!=1:raise HTTPException(409,detail={'code':'chat_operation_closed'})

async def failed(engine,operation,error):
    # Separate short transaction also handles lost commit acknowledgement. A
    # completed receipt is never overwritten by this best-effort cleanup.
    detail=getattr(error,'detail',{})
    code=detail.get('code') if isinstance(detail,dict) else None
    uncertain=operation.model_started and (isinstance(error,(asyncio.CancelledError,TimeoutError)) or code in {'ai_timeout','ai_transport_error'} or not isinstance(error,HTTPException))
    async with async_sessionmaker(engine,expire_on_commit=False)() as db:
        await db.execute(text("""UPDATE discovery_chat_operations SET status=:status,
          finished_at=clock_timestamp() WHERE user_id=:u AND request_id=:r AND status='RUNNING'"""),
          {'u':operation.owner,'r':operation.request_id,'status':'UNCERTAIN' if uncertain else 'FAILED'})
        await db.commit()

async def read(db,owner,key):
    row=(await db.execute(text("""SELECT status,deadline,deadline<=clock_timestamp() expired,
      response FROM discovery_chat_operations WHERE user_id=:u AND request_id=:r"""),{'u':owner,'r':key})).mappings().first()
    if not row:raise HTTPException(404,detail={'code':'chat_operation_not_found'})
    return {'request_id':str(key),'status':row['status'],'recoverable':bool(row['expired'] and row['status'] in ('RUNNING','UNCERTAIN')),
      'response':row['response'] if row['status']=='COMPLETED' else None}

async def release(db,owner,key):
    result=await db.execute(text("""UPDATE discovery_chat_operations SET status='ABANDONED',finished_at=clock_timestamp()
      WHERE user_id=:u AND request_id=:r AND status IN ('RUNNING','UNCERTAIN')
      AND deadline<=clock_timestamp()"""),{'u':owner,'r':key})
    if result.rowcount!=1:raise HTTPException(409,detail={'code':'chat_not_recoverable'})
    await db.commit()
    return {'request_id':str(key),'status':'ABANDONED','replayed':False}


async def cancel(db,owner,key,payload=None):
    # Same row fence as before_apply: either cancellation or commit wins.
    if payload is not None:
        if payload.request_id!=key:raise HTTPException(422,detail={'code':'invalid_chat_request'})
        # A cancellation can arrive before the POST's claim. A durable tombstone
        # prevents that delayed claim from starting the model/applying an intent.
        await db.execute(text("""INSERT INTO discovery_chat_operations(user_id,request_id,payload_hash,base_version,status,deadline,finished_at)
          VALUES(:u,:r,:hash,:version,'ABANDONED',clock_timestamp(),clock_timestamp()) ON CONFLICT DO NOTHING"""),{'u':owner,'r':key,'hash':payload_digest(payload),'version':payload.version})
    row=(await db.execute(text('SELECT status,response,payload_hash FROM discovery_chat_operations WHERE user_id=:u AND request_id=:r FOR UPDATE'),{'u':owner,'r':key})).mappings().first()
    if not row:raise HTTPException(404,detail={'code':'chat_operation_not_found'})
    if payload is not None and row['payload_hash']!=payload_digest(payload):raise HTTPException(409,detail={'code':'chat_request_reused'})
    if row['status'] in ('RUNNING','UNCERTAIN'):
        await db.execute(text("UPDATE discovery_chat_operations SET status='ABANDONED',finished_at=clock_timestamp() WHERE user_id=:u AND request_id=:r"),{'u':owner,'r':key})
    await db.commit()
    return {'request_id':str(key),'status':'ABANDONED' if row['status'] in ('RUNNING','UNCERTAIN') else row['status'],'response':row['response'] if row['status']=='COMPLETED' else None}
