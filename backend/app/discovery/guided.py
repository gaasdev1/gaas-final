"""Solo sessions reuse Discovery snapshots; receipts share the decision transaction."""
import json
from uuid import UUID,uuid4
from fastapi import HTTPException
from sqlalchemy import text
from app.discovery.contracts import DiscoveryIntent
from app.discovery.catalog import catalog_cards
from app.discovery.ranking import hard_match
from app.config.settings import get_settings


async def ready(db):
    from app.discovery.store import capabilities
    return (await capabilities(db))['guided_ready']


async def require_ready(db):
    if not await ready(db):raise HTTPException(503,detail={'code':'guided_migration_required'})


async def read(db,user,session_id,lock=False):
    row=(await db.execute(text('SELECT * FROM discovery_sessions WHERE id=:id AND user_id=:user'+(' FOR UPDATE' if lock else '')),{'id':session_id,'user':user})).mappings().first()
    if not row:raise HTTPException(404,detail={'code':'session_not_found'})
    return dict(row)


def metadata(row):
    try:
        value=json.loads(row['result_kind'] or '{}')
        return value if isinstance(value,dict) else {}
    except (ValueError,TypeError):return {}

def is_refinement(old,new):
    from app.discovery.genres import genre_keys
    keys=lambda values:set().union(*(genre_keys(v) for v in values)) if values else set()
    return (old.category==new.category and old.personalization==new.personalization
      and keys(old.genres)<=keys(new.genres) and keys(old.exclude_genres)<=keys(new.exclude_genres)
      and old.moods==new.moods and old.popularity==new.popularity
      and (old.max_minutes is None or new.max_minutes is not None and new.max_minutes<=old.max_minutes)
      and (old.min_year is None or new.min_year is not None and new.min_year>=old.min_year)
      and (old.max_year is None or new.max_year is not None and new.max_year<=old.max_year)
      and (not old.languages or bool(new.languages) and set(new.languages)<=set(old.languages))
      and (not old.platform_required or new.platform_required and set(new.platform_ids)<=set(old.platform_ids)))

async def ranked_candidates(db,row):
    from app.discovery import store
    from app.discovery.signals import effective_declared,derived_weights
    from app.discovery.adaptive import rank,diverse_final
    prefs,_=effective_declared(await store.preferences(db,row['user_id']))
    intent=store.effective_intent(DiscoveryIntent.model_validate(row['intent']),prefs)
    settings=get_settings()
    cards=[c for _,c in await catalog_cards(db,intent=intent) if c.get('image_url') and hard_match(c,intent,settings.discovery_region,settings.discovery_availability_max_days)]
    decisions=[dict(d) for d in (await db.execute(text('SELECT content_id,decision_kind FROM discovery_session_decisions WHERE user_id=:user AND session_id=:id ORDER BY confirmed_at'),{'user':row['user_id'],'id':row['id']})).mappings()]
    from app.discovery.consumption import consumed_sql
    consumed=set(map(str,(await db.scalars(text(consumed_sql()),{'user':row['user_id']})).all()))
    decisions=[d for d in decisions if str(d['content_id']) not in consumed]
    rejected={str(d['content_id']) for d in decisions if d['decision_kind']=='not_now'}
    ranked=rank(cards,prefs,await derived_weights(db,row['user_id']),intent,decisions,row['id'])
    return cards,diverse_final([c for c in ranked if c['id'] not in consumed|rejected]),decisions,intent

async def public(db,row):
    count=row['_decision_count'] if '_decision_count' in row else await db.scalar(text('SELECT count(*) FROM discovery_session_decisions WHERE session_id=:id AND user_id=:user'),{'id':row['id'],'user':row['user_id']})
    info=metadata(row);settings=get_settings()
    from app.discovery import store
    intent=store.effective_intent(DiscoveryIntent.model_validate(row['intent']),await store.preferences(db,row['user_id']))
    cards={c['id']:c for _,c in await catalog_cards(db,row['final_ids']) if hard_match(c,intent,settings.discovery_region,settings.discovery_availability_max_days)} if row['status'] in ('READY','CHOSEN') else {}
    if cards:
        from app.discovery.consumption import consumed_sql
        excluded=row['_excluded_ids'] if '_excluded_ids' in row else (await db.scalars(text(consumed_sql()+" UNION SELECT content_id FROM discovery_session_decisions WHERE user_id=:user AND session_id=:id AND decision_kind='not_now'"),{'user':row['user_id'],'id':row['id']})).all()
        for key in excluded:cards.pop(str(key),None)
    for c in cards.values():c['affinity']=info.get('explanations',{}).get(c['id'],({'version':'manual-choice-v1','reasons':['Hai scelto direttamente questo titolo; non è un match automatico']} if str(row['chosen_content_id'])==c['id'] else {'version':'legacy','reasons':['Selezione salvata con la versione precedente']}))
    return {'id':str(row['id']),'category':row['category'],'feed_revision':row['feed_revision'],'status':row['status'],
      'updated_at':row['updated_at'].isoformat(),'decision_count':count,'target_decisions':None,'readiness':info.get('readiness',{'policy_version':'adaptive-v1' if info.get('seed') else 'legacy','ready':row['status'] in ('READY','CHOSEN'),'label':'Proposte pronte' if cards else 'Esplora'}),'result_kind':'adaptive' if info else row['result_kind'],
      'chosen_content_id':str(row['chosen_content_id']) if row['chosen_content_id'] else None,
      'final_items':[cards[str(key)] for key in row['final_ids'] if str(key) in cards]}


async def current_public(db,user,revision):
    """Owned, revision-scoped restoration; never creates a session."""
    if not await ready(db):return None
    from app.discovery.consumption import consumed_sql
    row=(await db.execute(text("""WITH current AS (
      SELECT s.* FROM discovery_sessions s JOIN discovery_states d
      ON d.user_id=s.user_id AND d.feed_revision=s.feed_revision
      WHERE s.user_id=:user AND s.feed_revision=:revision
      AND s.status IN ('ACTIVE','READY','CHOSEN') ORDER BY s.created_at DESC LIMIT 1)
      SELECT current.*,
      (SELECT count(*) FROM discovery_session_decisions WHERE user_id=:user AND session_id=current.id) _decision_count,
      ARRAY("""+consumed_sql()+""" UNION SELECT content_id FROM discovery_session_decisions
        WHERE user_id=:user AND session_id=current.id AND decision_kind='not_now') _excluded_ids
      FROM current"""),{'user':user,'revision':revision})).mappings().first()
    return await public(db,dict(row)) if row else None


async def start(db,user,revision):
    await require_ready(db)
    # Restoring an existing owned session is a read. Keep the serialized path
    # below for creation; do not acquire account/state write locks on each reload.
    current=(await db.execute(text("""SELECT s.* FROM discovery_sessions s
      JOIN discovery_states d ON d.user_id=s.user_id AND d.feed_revision=s.feed_revision
      WHERE s.user_id=:user AND s.feed_revision=:revision
      AND s.status IN ('ACTIVE','READY','CHOSEN') ORDER BY s.created_at DESC LIMIT 1"""),
      {'user':user,'revision':revision})).mappings().first()
    if current:
        result=await public(db,dict(current));await db.commit();return result
    await db.execute(text('SELECT id FROM profiles WHERE id=:user FOR UPDATE'),{'user':user})
    state=(await db.execute(text('SELECT * FROM discovery_states WHERE user_id=:user FOR UPDATE'),{'user':user})).mappings().first()
    if not state or state['feed_revision']!=revision:raise HTTPException(409,detail={'code':'stale_feed'})
    prior=(await db.execute(text("SELECT * FROM discovery_sessions WHERE user_id=:user AND status IN ('ACTIVE','READY','CHOSEN') ORDER BY created_at DESC LIMIT 1"),{'user':user})).mappings().first()
    if prior and prior['feed_revision']==revision:
        result=await public(db,dict(prior));await db.commit();return result
    await db.execute(text("UPDATE discovery_sessions SET status='SUPERSEDED',updated_at=now() WHERE user_id=:user AND status IN ('ACTIVE','READY')"),{'user':user})
    key=uuid4()
    await db.execute(text('''INSERT INTO discovery_sessions(id,user_id,category,feed_revision,intent,candidate_ids,result_kind)
      VALUES(:id,:user,:category,:revision,CAST(:intent AS jsonb),:candidates,:metadata)'''),
      {'id':key,'user':user,'category':state['intent']['category'],'revision':revision,'intent':json.dumps(state['intent']),'candidates':state['candidate_ids'],'metadata':json.dumps({'seed':str(state['seed'])})})
    # A narrower answer to a discriminating question retains compatible evidence.
    # Explicit reset/new seed, changed direction, completed searches and legacy rows do not inherit.
    if prior and prior['status'] in ('ACTIVE','READY') and metadata(prior).get('seed')==str(state['seed']) and is_refinement(DiscoveryIntent.model_validate(prior['intent']),DiscoveryIntent.model_validate(state['intent'])):
        settings=get_settings()
        from app.discovery.store import effective_intent,preferences
        narrowed=effective_intent(DiscoveryIntent.model_validate(state['intent']),await preferences(db,user))
        inherited=(await db.execute(text('SELECT content_id FROM discovery_session_decisions WHERE user_id=:user AND session_id=:old'),{'user':user,'old':prior['id']})).scalars().all()
        compatible=[UUID(c['id']) for _,c in await catalog_cards(db,inherited) if hard_match(c,narrowed,settings.discovery_region,settings.discovery_availability_max_days)]
        if compatible:
            await db.execute(text('''INSERT INTO discovery_session_decisions(user_id,session_id,content_id,decision_kind,request_id,confirmed_at)
              SELECT user_id,:new,content_id,decision_kind,request_id,confirmed_at FROM discovery_session_decisions WHERE user_id=:user AND session_id=:old AND content_id=ANY(:ids)'''),{'new':key,'user':user,'old':prior['id'],'ids':compatible})
            await select_final(db,await read(db,user,key))
    result=await public(db,await read(db,user,key));await db.commit();return result


async def validate_decision(db,user,session_id,content_id):
    from app.discovery.timing import span
    with span('session_lock'):row=await read(db,user,session_id,lock=True)
    if row['status'] not in ('ACTIVE','READY','SUPERSEDED'):raise HTTPException(409,detail={'code':'session_closed'})
    if content_id not in row['candidate_ids']:raise HTTPException(422,detail={'code':'content_outside_session'})
    s=get_settings();entries=await catalog_cards(db,[content_id])
    if not entries or not hard_match(entries[0][1],DiscoveryIntent.model_validate(row['intent']),s.discovery_region,s.discovery_availability_max_days):
        raise HTTPException(409,detail={'code':'session_constraints_changed'})
    return row


async def select_final(db,row):
    from app.discovery.adaptive import readiness,Policy
    cards,ranked,decisions,intent=await ranked_candidates(db,row)
    settings=get_settings();policy=Policy(settings.match_minimum_decisions,settings.match_minimum_dimensions,settings.match_stable_updates,settings.match_coherence,settings.match_minimum_interests)
    prior=metadata(row);progress=readiness(decisions,cards,ranked,intent,prior.get('readiness'),policy)
    chosen=ranked[:3]
    envelope={'version':'adaptive-v1','seed':prior.get('seed'),'readiness':progress,'explanations':{c['id']:c['affinity'] for c in chosen}}
    status='SUPERSEDED' if row['status']=='SUPERSEDED' else 'READY' if progress['ready'] else 'ACTIVE'
    updated=(await db.execute(text("""UPDATE discovery_sessions SET final_ids=:ids,result_kind=:kind,status=:status,updated_at=clock_timestamp()
      WHERE id=:id AND user_id=:user RETURNING *,
      (SELECT count(*) FROM discovery_session_decisions WHERE session_id=:id AND user_id=:user) _decision_count"""),
      {'id':row['id'],'user':row['user_id'],'ids':[UUID(c['id']) for c in chosen],'kind':json.dumps(envelope),'status':status})).mappings().one()
    return dict(updated)

async def attach(db,row,content_id,kind,request_id):
    # A consumed judgment does not erase the independent interest axis recorded for this search.
    await db.execute(text("""INSERT INTO discovery_session_decisions(user_id,session_id,content_id,decision_kind,request_id)
      VALUES(:user,:session,:content,:kind,:request) ON CONFLICT(session_id,content_id) DO UPDATE
      SET decision_kind=EXCLUDED.decision_kind,request_id=EXCLUDED.request_id,confirmed_at=now()
      WHERE NOT(EXCLUDED.decision_kind LIKE 'watched_%'
        AND discovery_session_decisions.decision_kind IN ('interested','not_now','superlike'))"""),
      {'user':row['user_id'],'session':row['id'],'content':content_id,'kind':kind,'request':request_id})
    updated=await select_final(db,row)
    return await public(db,updated)


async def finish(db,user,session_id,choice=None):
    await require_ready(db)
    await db.execute(text('SELECT id FROM profiles WHERE id=:user FOR UPDATE'),{'user':user})
    row=await read(db,user,session_id,lock=True)
    if row['status'] not in ('ACTIVE','READY','CHOSEN'):raise HTTPException(409,detail={'code':'session_closed'})
    if row['status']=='CHOSEN':
        if choice and row['chosen_content_id']!=choice:raise HTTPException(409,detail={'code':'choice_already_confirmed'})
        result=await public(db,row);await db.commit();return result
    if choice:
        if row['chosen_content_id'] and row['chosen_content_id']!=choice:raise HTTPException(409,detail={'code':'choice_already_confirmed'})
        if choice not in row['candidate_ids'] and choice not in row['final_ids']:raise HTTPException(422,detail={'code':'content_outside_session'})
        s=get_settings();cards=await catalog_cards(db,[choice])
        from app.discovery.store import decision_status
        status=(await decision_status(db,user)).get(str(choice))
        rejected=await db.scalar(text("SELECT EXISTS(SELECT 1 FROM swipes WHERE user_id=:user AND content_id=:id AND (decision_kind IN ('watched_liked','watched_disliked') OR decision_kind IS NULL))"),{'user':user,'id':choice})
        session_rejected=await db.scalar(text("SELECT EXISTS(SELECT 1 FROM discovery_session_decisions WHERE user_id=:user AND session_id=:sid AND content_id=:id AND decision_kind='not_now')"),{'user':user,'sid':session_id,'id':choice})
        from app.discovery.consumption import consumed_sql
        saved_watched=await db.scalar(text('SELECT EXISTS(SELECT 1 FROM ('+consumed_sql()+') consumed WHERE content_id=:id)'),{'user':user,'id':choice})
        from app.discovery.store import effective_intent,preferences
        current_intent=effective_intent(DiscoveryIntent.model_validate(row['intent']),await preferences(db,user))
        if rejected or saved_watched or session_rejected or not cards or not hard_match(cards[0][1],current_intent,s.discovery_region,s.discovery_availability_max_days):
            raise HTTPException(409,detail={'code':'choice_no_longer_eligible'})
        await db.execute(text("UPDATE discovery_sessions SET status='CHOSEN',chosen_content_id=:choice,final_ids=:final_ids,updated_at=clock_timestamp() WHERE id=:id AND user_id=:user"),{'id':session_id,'user':user,'choice':choice,'final_ids':[choice,*[c for c in row['final_ids'] if c!=choice]][:3]})
    else:await select_final(db,row)
    result=await public(db,await read(db,user,session_id));await db.commit();return result
