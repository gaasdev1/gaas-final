"""Solo sessions reuse Discovery snapshots; receipts share the decision transaction."""
import json
from uuid import UUID,uuid4
from fastapi import HTTPException
from sqlalchemy import text
from app.discovery.contracts import DiscoveryIntent
from app.discovery.catalog import catalog_cards,ranking_cards
from app.discovery.ranking import hard_match
from app.config.settings import get_settings


async def ready(db):
    from app.discovery.store import capabilities
    return (await capabilities(db))['guided_ready']


async def require_ready(db):
    if not await ready(db):raise HTTPException(503,detail={'code':'guided_migration_required'})


async def read(db,user,session_id,lock=False):
    row=(await db.execute(text('SELECT s.*,d.feed_revision _current_revision FROM discovery_sessions s LEFT JOIN discovery_states d ON d.user_id=s.user_id WHERE s.id=:id AND s.user_id=:user'+(' FOR UPDATE OF s' if lock else '')),{'id':session_id,'user':user})).mappings().first()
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
    from app.discovery.signals import effective_declared,DERIVED_SQL,GENRE_ALIASES
    from app.discovery.adaptive import rank,diverse_final,features
    prefs,_=effective_declared(await store.preferences(db,row['user_id']))
    intent=store.effective_intent(DiscoveryIntent.model_validate(row['intent']),prefs)
    settings=get_settings()
    cards=[c for c in await ranking_cards(db,intent=intent) if c.get('image_url') and hard_match(c,intent,settings.discovery_region,settings.discovery_availability_max_days)]
    from app.discovery.consumption import consumed_sql
    # One sequential round trip, same ownership and consumption predicates.
    signals=(await db.execute(text('''SELECT ARRAY('''+consumed_sql()+''') consumed,
      (SELECT COALESCE(jsonb_agg(jsonb_build_object('content_id',content_id,
        'decision_kind',decision_kind) ORDER BY confirmed_at),'[]'::jsonb)
       FROM discovery_session_decisions WHERE user_id=:user AND session_id=:id) decisions,
      clock_timestamp() _validated_at,
      (SELECT feed_revision FROM discovery_states WHERE user_id=:user) _current_revision,
      (SELECT COALESCE(jsonb_object_agg(name,weight),'{}'::jsonb) FROM ('''+DERIVED_SQL+''') learned) learned'''),
      {'user':row['user_id'],'id':row['id'],'genre_aliases':GENRE_ALIASES})).mappings().one()
    decisions=[{'content_id':UUID(d['content_id']),'decision_kind':d['decision_kind']} for d in signals['decisions']]
    consumed=set(map(str,signals['consumed']))
    row['_validated_at']=signals['_validated_at'];row['_current_revision']=signals['_current_revision'];row['_decision_count']=len(signals['decisions'])
    decisions=[d for d in decisions if str(d['content_id']) not in consumed]
    rejected={str(d['content_id']) for d in decisions if d['decision_kind']=='not_now'}
    # Private operation-local snapshot, under the same account/session lock.
    # Reuse it when serializing this result, never across requests or users.
    row['_excluded_ids']=[UUID(key) for key in consumed|rejected]
    learned=signals['learned']
    from app.discovery.timing import span
    with span('features'):row['_features']={str(card['id']):features(card) for card in cards}
    with span('ranking'):ranked=rank(cards,prefs,learned,intent,decisions,row['id'],feature_by_id=row['_features'])
    return cards,diverse_final([c for c in ranked if c['id'] not in consumed|rejected]),decisions,intent

def current_policy():
    from app.discovery.adaptive import Policy
    s=get_settings()
    return Policy(s.match_minimum_decisions,s.match_minimum_dimensions,s.match_stable_updates,s.match_coherence,s.match_minimum_interests,mode=s.match_readiness_policy)


async def public(db,row):
    from app.discovery.adaptive import readiness,canonical_dimensions,readiness_version,policy_signature
    from app.discovery import store
    row=dict(row);info=metadata(row);settings=get_settings();persisted=row['status'];status=persisted
    progress=dict(info.get('readiness') or {'policy_version':'legacy','ready':False,'label':'Esplora'});progress['dimensions']=sorted(canonical_dimensions(progress.get('dimensions',[])))
    notice=None;validated_at=None;chosen=persisted=='CHOSEN'
    # Never turn a GET into a new stability observation or a session mutation.
    policy=current_policy();changed_policy=bool(info.get('readiness')) and progress.get('policy_signature')!=policy_signature(policy)
    if persisted=='READY' or (not chosen and changed_policy):
        if '_validated_progress' in row:
            progress=row['_validated_progress']
        else:
            all_cards,ranked,decisions,intent=await ranked_candidates(db,row)
            progress=readiness(decisions,all_cards,ranked,intent,info.get('readiness'),current_policy(),feature_by_id=row['_features'],advance_stability=False)
        validated_at=row['_validated_at'].isoformat()
        if persisted!='READY':progress={**progress,'ready':False}
        if persisted=='READY' and (not progress['ready'] or row.get('_current_revision')!=row['feed_revision']):
            status='SUPERSEDED' if row.get('_current_revision')!=row['feed_revision'] else 'ACTIVE'
            progress={**progress,'ready':False}
            notice='Le proposte sono cambiate. Continua a esplorare o modifica la ricerca.'
    elif not chosen:
        progress={**progress,'policy_version':readiness_version(policy),'ready':False}
    count=row['_decision_count'] if '_decision_count' in row else await db.scalar(text('SELECT count(*) FROM discovery_session_decisions WHERE session_id=:id AND user_id=:user'),{'id':row['id'],'user':row['user_id']})
    intent=store.effective_intent(DiscoveryIntent.model_validate(row['intent']),await store.preferences(db,row['user_id']))
    entries=await catalog_cards(db,row['final_ids']) if status in ('READY','CHOSEN') else []
    cards={c['id']:c for _,c in entries if (chosen and c['id']==str(row['chosen_content_id'])) or hard_match(c,intent,settings.discovery_region,settings.discovery_availability_max_days)}
    if cards:
        from app.discovery.consumption import consumed_sql
        excluded=row['_excluded_ids'] if '_excluded_ids' in row else (await db.scalars(text(consumed_sql()+" UNION SELECT content_id FROM discovery_session_decisions WHERE user_id=:user AND session_id=:id AND decision_kind='not_now'"),{'user':row['user_id'],'id':row['id']})).all()
        for key in excluded:
            if not chosen or str(key)!=str(row['chosen_content_id']):cards.pop(str(key),None)
    if status=='READY' and len(cards)<min(3,current_policy().minimum_interests):
        status='ACTIVE';progress={**progress,'ready':False};notice='Le proposte sono cambiate. Continua a esplorare o modifica la ricerca.'
    for c in cards.values():c['affinity']=info.get('explanations',{}).get(c['id'],({'version':'manual-choice-v1','reasons':['Hai scelto direttamente questo titolo; non è un match automatico']} if str(row['chosen_content_id'])==c['id'] else {'version':'legacy','reasons':['Selezione salvata con la versione precedente']}))
    if not chosen and '_validated_progress' not in row:
        from app.discovery.readiness_metrics import observe
        observe(progress)
    return {'id':str(row['id']),'category':row['category'],'feed_revision':row['feed_revision'],'status':status,'persisted_status':persisted,
      'updated_at':row['updated_at'].isoformat(),'validated_at':validated_at,'presentable':status=='CHOSEN' or (status=='READY' and progress.get('ready') is True),'result_notice':notice,
      'decision_count':count,'target_decisions':None,'readiness':progress,'result_kind':'adaptive' if info else row['result_kind'],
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
            await select_final(db,await read(db,user,key),advance_stability=False)
    result=await public(db,await read(db,user,key));await db.commit();return result


def validate_catalog(row,entries):
    s=get_settings()
    if not entries or not hard_match(entries[0][1],DiscoveryIntent.model_validate(row['intent']),s.discovery_region,s.discovery_availability_max_days):
        raise HTTPException(409,detail={'code':'session_constraints_changed'})

async def validate_decision(db,user,session_id,content_id,*,catalog=True):
    from app.discovery.timing import span
    with span('session_lock'):row=await read(db,user,session_id,lock=True)
    if row['status'] not in ('ACTIVE','READY','SUPERSEDED'):raise HTTPException(409,detail={'code':'session_closed'})
    if content_id not in row['candidate_ids']:raise HTTPException(422,detail={'code':'content_outside_session'})
    if catalog:validate_catalog(row,await catalog_cards(db,[content_id]))
    return row


async def select_final(db,row,*,advance_stability=False):
    from app.discovery.adaptive import readiness,Policy
    cards,ranked,decisions,intent=await ranked_candidates(db,row)
    policy=current_policy()
    from app.discovery.timing import span
    prior=metadata(row)
    with span('readiness'):progress=readiness(decisions,cards,ranked,intent,prior.get('readiness'),policy,feature_by_id=row['_features'],advance_stability=advance_stability)
    chosen=ranked[:3]
    envelope={'version':'adaptive-v1','seed':prior.get('seed'),'readiness':progress,'explanations':{c['id']:c['affinity'] for c in chosen}}
    status='SUPERSEDED' if row['status']=='SUPERSEDED' else 'READY' if progress['ready'] else 'ACTIVE'
    updated=(await db.execute(text("""UPDATE discovery_sessions SET final_ids=:ids,result_kind=:kind,status=:status,updated_at=clock_timestamp()
      WHERE id=:id AND user_id=:user RETURNING *,
      (SELECT count(*) FROM discovery_session_decisions WHERE session_id=:id AND user_id=:user) _decision_count"""),
      {'id':row['id'],'user':row['user_id'],'ids':[UUID(c['id']) for c in chosen],'kind':json.dumps(envelope),'status':status})).mappings().one()
    return {**dict(updated),'_excluded_ids':row['_excluded_ids'],'_validated_progress':progress,'_validated_at':row['_validated_at'],'_current_revision':row['_current_revision']}

async def attach(db,row,content_id,kind,request_id,*,advance_stability=True):
    # A consumed judgment does not erase the independent interest axis recorded for this search.
    await db.execute(text("""INSERT INTO discovery_session_decisions(user_id,session_id,content_id,decision_kind,request_id)
      VALUES(:user,:session,:content,:kind,:request) ON CONFLICT(session_id,content_id) DO UPDATE
      SET decision_kind=EXCLUDED.decision_kind,request_id=EXCLUDED.request_id,confirmed_at=now()
      WHERE NOT(EXCLUDED.decision_kind LIKE 'watched_%'
        AND discovery_session_decisions.decision_kind IN ('interested','not_now','superlike'))"""),
      {'user':row['user_id'],'session':row['id'],'content':content_id,'kind':kind,'request':request_id})
    updated=await select_final(db,row,advance_stability=advance_stability)
    return await public(db,updated)


async def finish(db,user,session_id,choice=None):
    await require_ready(db)
    await db.execute(text('SELECT id FROM profiles WHERE id=:user FOR UPDATE'),{'user':user})
    row=await read(db,user,session_id,lock=True)
    if row['status'] not in ('ACTIVE','READY','CHOSEN'):raise HTTPException(409,detail={'code':'session_closed'})
    if row['status']=='CHOSEN':
        if choice and row['chosen_content_id']!=choice:raise HTTPException(409,detail={'code':'choice_already_confirmed'})
        result=await public(db,row);await db.commit();return result
    revision=await db.scalar(text('SELECT feed_revision FROM discovery_states WHERE user_id=:user FOR UPDATE'),{'user':user})
    if revision!=row['feed_revision']:raise HTTPException(409,detail={'code':'stale_feed'})
    if choice and row['status']=='READY':
        view=await public(db,row)
        if not view['presentable']:raise HTTPException(409,detail={'code':'result_obsolete','message':view['result_notice']})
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
