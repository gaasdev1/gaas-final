from uuid import uuid4
import json
from datetime import datetime,timezone,timedelta
from fastapi import HTTPException
from sqlalchemy import text

KINDS={'right':'interested','left':'not_now','superlike':'superlike','unseen':'not_now'}
ACTIONS={'interested':'like','not_now':'not_interested','superlike':'like','watched_liked':'like','watched_disliked':'dislike'}


async def save_decision(db,user_id,content_id,kind,request_id=None,expected_version=None,session_id=None,expected_catalog_updated_at=None):
    if kind not in ACTIONS:raise HTTPException(422,detail={'code':'invalid_decision_kind'})
    # Serialize quota and same-account changes. A request from another account cannot choose this ID.
    from app.discovery.timing import span
    with span('account_lock'):await db.execute(text('SELECT id FROM profiles WHERE id=:user FOR UPDATE'),{'user':user_id})
    from app.discovery import guided
    from app.discovery.quota import used as super_used
    receipts=await guided.ready(db) if request_id or session_id else False
    if session_id and (not receipts or not request_id):raise HTTPException(503,detail={'code':'guided_migration_required'})
    locked_row=None
    if receipts and request_id:
        if session_id:
            # This statement MUST follow the account lock: a lock acquired in
            # the same CTE would retain a pre-wait snapshot and miss a receipt.
            owned=(await db.execute(text('''WITH receipt AS MATERIALIZED (
              SELECT * FROM decision_receipts WHERE user_id=:user AND request_id=:request)
              SELECT s.*,d.feed_revision _current_revision,
                r.content_id _receipt_content,r.decision_kind _receipt_kind,
                r.session_id _receipt_session,r.response _receipt_response
              FROM (VALUES(1)) base(n) LEFT JOIN receipt r ON true
              LEFT JOIN LATERAL (SELECT s.* FROM discovery_sessions s
                WHERE s.user_id=:user AND s.id=:session AND r.request_id IS NULL FOR UPDATE) s ON true
              LEFT JOIN discovery_states d ON d.user_id=s.user_id'''),
              {'user':user_id,'request':request_id,'session':session_id})).mappings().one()
            receipt=({'content_id':owned['_receipt_content'],'decision_kind':owned['_receipt_kind'],
                      'session_id':owned['_receipt_session'],'response':owned['_receipt_response']}
                     if owned['_receipt_response'] is not None else None)
            if receipt is None:
                if owned['id'] is None:raise HTTPException(404,detail={'code':'session_not_found'})
                locked_row=dict(owned)
        else:
            receipt=(await db.execute(text('SELECT * FROM decision_receipts WHERE user_id=:user AND request_id=:request'),{'user':user_id,'request':request_id})).mappings().first()
        if receipt:
            if receipt['content_id']!=content_id or receipt['decision_kind']!=kind or receipt['session_id']!=session_id:
                raise HTTPException(409,detail={'code':'request_id_reused'})
            result=dict(receipt['response']);result['duplicate']=True
            quota=await super_used(db,user_id,await guided.ready(db))
            result['remaining_super_likes']=max(0,2-quota)
            if session_id:result['guided_session']=await guided.public(db,await guided.read(db,user_id,session_id))
            await db.commit();return result
    guided_row=await guided.validate_decision(db,user_id,session_id,content_id,catalog=False,locked_row=locked_row) if session_id else None
    from app.discovery.consumption import consumed_sql
    from app.discovery.quota import used_sql
    # Account lock already serializes owned changes. Read the content lock and
    # independent owned checks together, retaining the same validation order.
    prefix='';catalog_column='NULL';catalog_params={}
    if guided_row:
        from app.discovery.catalog import catalog_query
        catalog_sql,catalog_params=catalog_query([content_id])
        prefix='WITH session_catalog AS ('+catalog_sql+') '
        catalog_column='(SELECT to_jsonb(session_catalog) FROM session_catalog LIMIT 1)'
    checks=(await db.execute(text(prefix+'''SELECT c.id catalog_id,c.updated_at catalog_updated_at,s.*,
      '''+catalog_column+''' _session_catalog,
      EXISTS(SELECT 1 FROM ('''+consumed_sql(receipts,False)+''') consumed WHERE consumed.content_id=c.id) consumed,
      ('''+used_sql(receipts)+''') AS super_used,
      EXISTS(SELECT 1 FROM watchlist WHERE user_id=:user AND content_id=:content) AS vault_exists,
      (SELECT content_id FROM swipes WHERE user_id=:user AND request_id=:request LIMIT 1) AS request_content
      FROM content c LEFT JOIN swipes s ON s.user_id=:user AND s.content_id=c.id
      WHERE c.id=:content AND c.type IN ('movie','tv','series') FOR SHARE OF c'''),
      {**catalog_params,'content':content_id,'user':user_id,'request':request_id})).mappings().first()
    if guided_row:
        from app.discovery.catalog import serialize_rows
        guided.validate_catalog(guided_row,serialize_rows([checks['_session_catalog']] if checks and checks['_session_catalog'] else []))
    if not checks:raise HTTPException(404,detail={'code':'content_not_available'})
    if expected_catalog_updated_at is not None and checks['catalog_updated_at']!=expected_catalog_updated_at:
        raise HTTPException(409,detail={'code':'catalog_changed'})
    if checks['consumed'] and not kind.startswith('watched_'):raise HTTPException(409,detail={'code':'content_already_consumed'})
    previous=checks if checks['id'] is not None else None
    version=previous['decision_version'] if previous else 0
    if previous and (previous['decision_kind'] or '').startswith('watched_') and not kind.startswith('watched_'):
        raise HTTPException(409,detail={'code':'content_already_consumed','message':'Il giudizio dopo la visione resta conservato. Salva nel Vault senza trasformarlo in interesse.'})
    same=bool(previous and previous['decision_kind']==kind)
    if same and kind=='not_now' and previous['updated_at']<=datetime.now(timezone.utc)-timedelta(hours=24) and (request_id is None or request_id!=previous['request_id']):same=False
    if previous and request_id and previous['request_id']==request_id and not same:
        raise HTTPException(409,detail={'code':'request_id_reused','message':'Una richiesta già usata non può cambiare significato.'})
    if expected_version is not None and expected_version!=version and not same:
        raise HTTPException(409,detail={'code':'decision_changed','message':'La decisione è già cambiata. Rileggi lo stato prima di riprovare.'})
    if request_id:
        other=checks['request_content']
        if other and other!=content_id:raise HTTPException(409,detail={'code':'request_id_reused'})
    used=checks['super_used'] or 0
    vault_exists=checks['vault_exists']
    if kind=='superlike' and not same and used>=2:
        raise HTTPException(409,detail={'code':'super_limit','message':'Hai raggiunto il limite giornaliero di Super.'})
    if not same:
        await db.execute(text('''INSERT INTO swipes(id,user_id,content_id,action,decision_kind,request_id,decision_version,updated_at)
          VALUES(:id,:user,:content,CAST(:action AS swipe_action),:kind,:request,1,now())
          ON CONFLICT(user_id,content_id) DO UPDATE SET action=EXCLUDED.action,decision_kind=EXCLUDED.decision_kind,
          request_id=EXCLUDED.request_id,decision_version=swipes.decision_version+1,updated_at=now()'''),
          {'id':uuid4(),'user':user_id,'content':content_id,'action':ACTIONS[kind],'kind':kind,'request':request_id})
        version+=1
    if kind=='superlike':
        await db.execute(text('''INSERT INTO watchlist(id,user_id,content_id,watched) VALUES(:id,:user,:content,false)
          ON CONFLICT(user_id,content_id) DO NOTHING'''),{'id':uuid4(),'user':user_id,'content':content_id})
    if not same and vault_exists and kind.startswith('watched_'):
        await db.execute(text('''UPDATE watchlist SET watched=:watched,
          watched_at=CASE WHEN :watched THEN COALESCE(watched_at,now()) ELSE NULL END WHERE user_id=:user AND content_id=:content'''),
          {'watched':kind.startswith('watched_'),'user':user_id,'content':content_id})
    if not same and (kind.startswith('watched_') or (previous and (previous['decision_kind'] or '').startswith('watched_'))):
        from app.discovery import store
        db.info.pop('gaas_derived',None)
        state=(await db.execute(text('SELECT * FROM discovery_states WHERE user_id=:user'),{'user':user_id})).mappings().first()
        if state:await store.update(db,user_id,dict(state),state['intent'],state['conversation'],include_current_search_decisions=kind.startswith('watched_'))
    # Durable explicit preferences are untouched. Learned taste is derived from CURRENT watched_* rows,
    # so a retry adds no delta and changing a rating replaces its contribution.
    result={'interaction_saved':True,'taste_updated':not same and (kind.startswith('watched_') or bool(previous and (previous['decision_kind'] or '').startswith('watched_'))),
      'compatibility_score':None,'should_trigger_match':False,'match_type':'NONE','vault_updated':kind=='superlike',
      'remaining_super_likes':max(0,2-used-int(kind=='superlike' and not same)),
      'super_consumed':kind=='superlike' and not same,'profile_update':{'added_tags':[],'removed_or_penalized_tags':[]},'decision_kind':kind,'decision_version':version,'duplicate':same,'request_id':str(request_id) if request_id else None}
    if guided_row:
        with span('adaptive'):result['guided_session']=await guided.attach(db,guided_row,content_id,kind,request_id,advance_stability=not same)
    if receipts and request_id:
        with span('receipt_insert'):
            await db.execute(text('''INSERT INTO decision_receipts(user_id,request_id,content_id,decision_kind,session_id,response)
              VALUES(:user,:request,:content,:kind,:session,CAST(:response AS jsonb))'''),
              {'user':user_id,'request':request_id,'content':content_id,'kind':kind,'session':session_id,'response':json.dumps(result)})
    await db.commit()
    if result.get('guided_session'):
        from app.discovery.readiness_metrics import observe
        observe(result['guided_session']['readiness'],committed=True,replay=same)
    return result
