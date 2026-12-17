"""Neutral consumption uses immutable receipts, independent of ratings and bookmarks.
Existing receipt kind is unconstrained text; no schema change or history rewrite.
"""
import json
from fastapi import HTTPException
from sqlalchemy import text

def consumed_sql(receipts=True,legacy=True):
    kinds="('watched_liked','watched_disliked')"
    query="SELECT content_id FROM swipes WHERE user_id=:user AND (decision_kind IN "+kinds+(" OR decision_kind IS NULL" if legacy else '')+") UNION SELECT content_id FROM watchlist WHERE user_id=:user AND watched=true"
    if receipts:
        query+=" UNION SELECT content_id FROM (SELECT DISTINCT ON(content_id) content_id,response FROM decision_receipts WHERE user_id=:user AND decision_kind='consumption' ORDER BY content_id,created_at DESC,request_id DESC) latest WHERE (response->>'consumed')::boolean=true"
    return query

async def record_consumption(db,user,content,request,result):
    await db.execute(text("""INSERT INTO decision_receipts(user_id,request_id,content_id,decision_kind,response,created_at)
      VALUES(:user,:request,:content,'consumption',CAST(:response AS jsonb),clock_timestamp())"""),
      {'user':user,'request':request,'content':content,'response':json.dumps(result)})

async def mark(db,user,content,consumed,request):
    from app.discovery.guided import require_ready
    await require_ready(db)
    await db.execute(text('SELECT id FROM profiles WHERE id=:user FOR UPDATE'),{'user':user})
    previous=(await db.execute(text('SELECT content_id,decision_kind,response FROM decision_receipts WHERE user_id=:user AND request_id=:request'),{'user':user,'request':request})).mappings().first()
    if previous:
        if previous['content_id']!=content or previous['decision_kind']!='consumption' or previous['response'].get('consumed')!=consumed:raise HTTPException(409,detail={'code':'request_id_reused'})
        await db.commit();return {**previous['response'],'duplicate':True}
    if not await db.scalar(text("SELECT EXISTS(SELECT 1 FROM content WHERE id=:content AND type IN ('movie','tv','series'))"),{'content':content}):raise HTTPException(404,detail={'code':'content_not_available'})
    judged=await db.scalar(text("SELECT EXISTS(SELECT 1 FROM swipes WHERE user_id=:user AND content_id=:content AND decision_kind IN ('watched_liked','watched_disliked'))"),{'user':user,'content':content})
    if not consumed and judged:raise HTTPException(409,detail={'code':'judgment_preserved','message':'Il giudizio resta conservato. Puoi modificarlo, senza convertirlo in interesse.'})
    result={'ok':True,'consumption_saved':True,'consumed':consumed,'request_id':str(request),'duplicate':False,'taste_updated':False}
    await record_consumption(db,user,content,request,result)
    await db.execute(text('UPDATE watchlist SET watched=:watched,watched_at=CASE WHEN :watched THEN COALESCE(watched_at,now()) ELSE NULL END WHERE user_id=:user AND content_id=:content'),{'user':user,'content':content,'watched':consumed})
    from app.discovery import guided
    active=(await db.execute(text("SELECT * FROM discovery_sessions WHERE user_id=:user AND status IN ('ACTIVE','READY') FOR UPDATE"),{'user':user})).mappings().all()
    for row in active:await guided.select_final(db,dict(row))
    await db.commit();return result


async def remove_from_watched(db,user,content):
    """Remove the watched entry and its taste signal in one owned transaction."""
    from uuid import uuid4
    from app.discovery import guided,store
    await guided.require_ready(db)
    await db.execute(text('SELECT id FROM profiles WHERE id=:user FOR UPDATE'),{'user':user})
    params={'user':user,'content':content}
    owned=await db.scalar(text('SELECT EXISTS(SELECT 1 FROM ('+consumed_sql(legacy=False)+') consumed WHERE content_id=:content)'),params)
    if not owned:
        previous=(await db.execute(text("""SELECT response FROM decision_receipts WHERE user_id=:user
          AND content_id=:content AND decision_kind='consumption' ORDER BY created_at DESC,request_id DESC LIMIT 1"""),params)).scalar_one_or_none()
        if previous and previous.get('removed_from_vault') is True:
            await db.commit()
            return {**previous,'duplicate':True,'taste_updated':False}
        raise HTTPException(404,detail={'code':'watched_not_found'})

    judgment=await db.scalar(text("""DELETE FROM swipes WHERE user_id=:user AND content_id=:content
      AND decision_kind IN ('watched_liked','watched_disliked') RETURNING id"""),params)
    session_judgments=await db.execute(text("""DELETE FROM discovery_session_decisions
      WHERE user_id=:user AND content_id=:content AND decision_kind IN ('watched_liked','watched_disliked')"""),params)
    await db.execute(text('DELETE FROM watchlist WHERE user_id=:user AND content_id=:content'),params)
    request=uuid4()
    result={'ok':True,'consumption_saved':True,'consumed':False,'removed_from_vault':True,
            'judgment_removed':judgment is not None,'taste_updated':judgment is not None or session_judgments.rowcount>0,
            'request_id':str(request),'duplicate':False}
    # A previous neutral viewing may have a receipt even after the rating is gone.
    await record_consumption(db,user,content,request,result)
    db.info.pop('gaas_derived',None)
    state=(await db.execute(text('SELECT * FROM discovery_states WHERE user_id=:user'),params)).mappings().first()
    if state:
        await store.update(db,user,dict(state),state['intent'],state['conversation'],include_current_search_decisions=True)
    await db.commit()
    return result
