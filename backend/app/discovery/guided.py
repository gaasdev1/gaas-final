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


async def read(db,user,session_id,lock=False,*,snapshot=False):
    projection=''
    if snapshot:
        from app.discovery.consumption import consumed_sql
        projection=',(SELECT count(*) FROM discovery_session_decisions WHERE session_id=s.id AND user_id=:user) _decision_count,ARRAY('+consumed_sql()+" UNION SELECT content_id FROM discovery_session_decisions WHERE user_id=:user AND session_id=s.id AND decision_kind='not_now') _excluded_ids"
    row=(await db.execute(text('SELECT s.*,d.feed_revision _current_revision'+projection+' FROM discovery_sessions s LEFT JOIN discovery_states d ON d.user_id=s.user_id WHERE s.id=:id AND s.user_id=:user'+(' FOR UPDATE OF s' if lock else '')),{'id':session_id,'user':user})).mappings().first()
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
      and (old.min_public_rating is None or new.min_public_rating is not None and new.min_public_rating>=old.min_public_rating)
      and (not old.languages or bool(new.languages) and set(new.languages)<=set(old.languages))
      and (not old.platform_required or new.platform_required and set(new.platform_ids)<=set(old.platform_ids)))

async def ranked_candidates(db,row,*,release_read=False):
    if release_read and row.get('_pending_decision'):raise ValueError('Cannot release a decision transaction')
    from app.discovery import store
    from app.discovery.signals import effective_declared,DERIVED_SQL,GENRE_ALIASES
    from app.discovery.adaptive import rank,diverse_final,features
    prefs,_=effective_declared(await store.preferences(db,row['user_id']))
    intent=store.effective_intent(DiscoveryIntent.model_validate(row['intent']),prefs)
    settings=get_settings()
    indexed=current_policy().compatibility_version!='legacy'
    # Keep the evidence corpus separate from the runtime-filtered candidates.
    corpus=row.pop('_ranking_corpus',None)
    if corpus is None:corpus=await ranking_cards(db,intent=intent.model_copy(update={'max_minutes':None,'min_year':None,'max_year':None,'min_public_rating':None}) if indexed else intent)
    from app.discovery.proposal_rejections import excluded_proposals
    rejected_proposals=excluded_proposals(corpus,intent)
    cards=[c for c in corpus if c['id'] not in rejected_proposals and c.get('image_url') and hard_match(c,intent,settings.discovery_region,settings.discovery_availability_max_days)]
    from app.discovery.consumption import consumed_sql
    pending=row.pop('_pending_decision',None);prefix=''
    decision_rows='SELECT content_id,decision_kind,confirmed_at FROM discovery_session_decisions WHERE user_id=:user AND session_id=:id'
    params={'user':row['user_id'],'id':row['id'],'genre_aliases':GENRE_ALIASES,'created':row['created_at']}
    if pending:
        prefix='''WITH decision_change AS (
          INSERT INTO discovery_session_decisions(user_id,session_id,content_id,decision_kind,request_id)
          VALUES(:user,:id,:pending_content,:pending_kind,:pending_request)
          ON CONFLICT(session_id,content_id) DO UPDATE SET decision_kind=EXCLUDED.decision_kind,
            request_id=EXCLUDED.request_id,confirmed_at=now()
          WHERE NOT(EXCLUDED.decision_kind LIKE 'watched_%' AND discovery_session_decisions.decision_kind IN ('interested','not_now','superlike'))
          RETURNING content_id,decision_kind,confirmed_at) '''
        decision_rows+=' AND (content_id<>:pending_content OR NOT EXISTS(SELECT 1 FROM decision_change)) UNION ALL SELECT * FROM decision_change'
        params.update(pending_content=pending[0],pending_kind=pending[1],pending_request=pending[2])
    # One sequential round trip, same ownership and consumption predicates.
    current_only=intent.personalization=='current_search'
    evidence_column=''
    if indexed and not current_only:
        evidence_column=""", (SELECT COALESCE(jsonb_agg(jsonb_build_object('content_id',owned.content_id,
          'decision_kind',s.decision_kind,'saved',w.content_id IS NOT NULL)),'[]'::jsonb)
          FROM (SELECT content_id FROM swipes WHERE user_id=:user AND decision_kind IN ('watched_liked','watched_disliked','interested','superlike')
                UNION SELECT content_id FROM watchlist WHERE user_id=:user) owned
          LEFT JOIN swipes s ON s.user_id=:user AND s.content_id=owned.content_id
          LEFT JOIN watchlist w ON w.user_id=:user AND w.content_id=owned.content_id) compatibility_signals """
    learned_sql="'{}'::jsonb" if current_only else "(SELECT COALESCE(jsonb_object_agg(name,weight),'{}'::jsonb) FROM ("+DERIVED_SQL+") learned)"
    signals=(await db.execute(text(prefix+'''SELECT ARRAY('''+consumed_sql()+''') consumed,
      (SELECT COALESCE(jsonb_agg(jsonb_build_object('content_id',content_id,
        'decision_kind',decision_kind,'inherited',confirmed_at<:created) ORDER BY confirmed_at),'[]'::jsonb)
       FROM ('''+decision_rows+''') current_decisions) decisions,
      clock_timestamp() _validated_at,
      (SELECT feed_revision FROM discovery_states WHERE user_id=:user) _current_revision,
      '''+learned_sql+''' learned'''+evidence_column),
      params)).mappings().one()
    decisions=[{'content_id':UUID(d['content_id']),'decision_kind':d['decision_kind'],**({'inherited':True} if d.get('inherited') else {})} for d in signals['decisions']]
    consumed=set(map(str,signals['consumed']))
    if indexed:
        from app.discovery.candidate_support import identity
        consumed_titles={identity(c) for c in corpus if c['id'] in consumed}
        consumed.update(c['id'] for c in corpus if identity(c) in consumed_titles)
    row['_validated_at']=signals['_validated_at'];row['_current_revision']=signals['_current_revision'];row['_decision_count']=len(signals['decisions'])
    compatibility_decisions=list(decisions)
    decisions=[d for d in decisions if str(d['content_id']) not in consumed]
    rejected={str(d['content_id']) for d in decisions if d['decision_kind']=='not_now'}
    if indexed:
        rejected_titles={identity(c) for c in corpus if c['id'] in rejected}
        rejected.update(c['id'] for c in corpus if identity(c) in rejected_titles)
    # Private operation-local snapshot, under the same account/session lock.
    # Reuse it when serializing this result, never across requests or users.
    row['_excluded_ids']=[UUID(key) for key in consumed|rejected]
    learned=signals['learned']
    def calculate():
        from app.discovery.timing import span
        with span('features'):row['_features']={str(card['id']):features(card) for card in cards}
        with span('ranking'):ranked=rank(cards,prefs,learned,intent,decisions,row['id'],feature_by_id=row['_features'])
        if indexed:
            from app.discovery.compatibility import CompatibilityIndex
            # Evidence remains in corpus. These titles cannot be proposed, so do
            # not compute a full compatibility/support payload only to discard it.
            ranked=[c for c in ranked if c['id'] not in consumed|rejected]
            with span('compatibility'):
                ranked=CompatibilityIndex(corpus,prefs,intent,signals.get('compatibility_signals',()),compatibility_decisions,consumed,
                  prioritize_current_search=metadata(row).get('prioritize_current_search') is True).order(ranked)
            row['_ranked_affinity']={c['id']:c['affinity'] for c in ranked}
        eligible=[c for c in ranked if c['id'] not in consumed|rejected]
        if indexed:
            seen=set();unique=[]
            for candidate in eligible:
                canonical=identity(candidate)
                if canonical not in seen:unique.append(candidate);seen.add(canonical)
            eligible=unique
        return cards,(eligible if indexed else diverse_final(eligible)),decisions,intent
    if release_read:
        row['_catalog_entries']=await catalog_cards(db,row['final_ids'])
        row['_effective_intent']=intent
        await db.rollback()
        from app.discovery.compute import run_snapshot
        return await run_snapshot(calculate)
    return calculate()


def current_policy():
    from app.discovery.adaptive import Policy
    s=get_settings()
    return Policy(s.match_minimum_decisions,s.match_minimum_dimensions,s.match_stable_updates,s.match_coherence,s.match_minimum_interests,mode=s.match_readiness_policy,compatibility_version=s.match_compatibility_policy)


async def public(db,row,*,snapshot=None,release_read=False):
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
            all_cards,ranked,decisions,intent=await ranked_candidates(db,row,release_read=release_read)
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
    intent=row.get('_effective_intent')
    if intent is None:intent=store.effective_intent(DiscoveryIntent.model_validate(row['intent']),await store.preferences(db,row['user_id']))
    entries=(row['_catalog_entries'] if '_catalog_entries' in row else await catalog_cards(db,row['final_ids'])) if status in ('READY','CHOSEN') else []
    cards={c['id']:c for _,c in entries if (chosen and c['id']==str(row['chosen_content_id'])) or hard_match(c,intent,settings.discovery_region,settings.discovery_availability_max_days)}
    excluded=row.get('_excluded_ids',[])
    if cards:
        from app.discovery.consumption import consumed_sql
        excluded=row['_excluded_ids'] if '_excluded_ids' in row else (await db.scalars(text(consumed_sql()+" UNION SELECT content_id FROM discovery_session_decisions WHERE user_id=:user AND session_id=:id AND decision_kind='not_now'"),{'user':row['user_id'],'id':row['id']})).all()
        for key in excluded:
            if not chosen or str(key)!=str(row['chosen_content_id']):cards.pop(str(key),None)
    if status=='READY' and (policy.mode=='candidate-support-v2' or policy.compatibility_version=='compatibility-v2'):
        supported=set(progress.get('supported_proposal_ids',[]))
        cards={key:card for key,card in cards.items() if key in supported}
        current_leader=(progress.get('top_ids') or [None])[0]
        stored_leader=str(row['final_ids'][0]) if row['final_ids'] else None
        if current_leader!=stored_leader or current_leader not in cards:
            status='ACTIVE';progress={**progress,'ready':False};cards={};notice='Le proposte sono cambiate. Continua a esplorare o modifica la ricerca.'
    if status=='READY' and len(cards)<(1 if policy.mode=='candidate-support-v2' or policy.compatibility_version=='compatibility-v2' else min(3,policy.minimum_interests)):
        status='ACTIVE';progress={**progress,'ready':False};notice='Le proposte sono cambiate. Continua a esplorare o modifica la ricerca.'
    explanations=row.get('_ranked_affinity',info.get('explanations',{})) if not chosen else info.get('explanations',{})
    for c in cards.values():c['affinity']=explanations.get(c['id'],({'version':'manual-choice-v1','reasons':['Hai scelto direttamente questo titolo; non è un match automatico']} if str(row['chosen_content_id'])==c['id'] else {'version':'legacy','reasons':['Selezione salvata con la versione precedente']}))
    if not chosen and '_validated_progress' not in row:
        from app.discovery.readiness_metrics import observe
        observe(progress)
    if snapshot is not None:
        snapshot.update(_decision_count=count,_excluded_ids=excluded,_catalog_entries=entries)
    return {'id':str(row['id']),'search_id':info.get('seed') or str(row['id']),'category':row['category'],'feed_revision':row['feed_revision'],'status':status,'persisted_status':persisted,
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


async def current_reference(db,user,revision):
    """Return an owned address and persisted status hint for an explicit read."""
    row=(await db.execute(text('''SELECT s.id,s.category,s.feed_revision,s.status persisted_status,
      CASE WHEN s.status='READY' THEN array_to_string(ARRAY(
        SELECT id FROM unnest(s.final_ids) AS proposals(id) ORDER BY id
      ), ',') END proposal_key,
      (SELECT count(*) FROM discovery_session_decisions WHERE user_id=:user AND session_id=s.id) decision_count
      FROM discovery_sessions s JOIN discovery_states d ON d.user_id=s.user_id AND d.feed_revision=s.feed_revision
      WHERE s.user_id=:user AND s.feed_revision=:revision AND s.status IN ('ACTIVE','READY','CHOSEN')
      ORDER BY s.created_at DESC LIMIT 1'''),{'user':user,'revision':revision})).mappings().first()
    return {**dict(row),'id':str(row['id'])} if row else None


async def start(db,user,revision,*,locked_state=None,commit=True):
    await require_ready(db)
    # Restoring an existing owned session is a read. Keep the serialized path
    # below for creation; do not acquire account/state write locks on each reload.
    # A fresh state returned by UPDATE in this transaction is already locked.
    # The caller must hold the account lock first (same order as decisions).
    if locked_state is not None and (locked_state['user_id']!=user or locked_state['feed_revision']!=revision):
        raise HTTPException(409,detail={'code':'stale_feed'})
    current=await current_public(db,user,revision) if locked_state is None else None
    if current:
        if commit:await db.commit()
        return current
    if locked_state is None:
        await db.execute(text('SELECT id FROM profiles WHERE id=:user FOR UPDATE'),{'user':user})
        state=(await db.execute(text('SELECT * FROM discovery_states WHERE user_id=:user FOR UPDATE'),{'user':user})).mappings().first()
    else:state=locked_state
    if not state or state['feed_revision']!=revision:raise HTTPException(409,detail={'code':'stale_feed'})
    prior=(await db.execute(text("SELECT * FROM discovery_sessions WHERE user_id=:user AND status IN ('ACTIVE','READY','CHOSEN') ORDER BY created_at DESC LIMIT 1"),{'user':user})).mappings().first()
    if prior and prior['feed_revision']==revision:
        result=await public(db,dict(prior))
        if commit:await db.commit()
        return result
    await db.execute(text("UPDATE discovery_sessions SET status='SUPERSEDED',updated_at=now() WHERE user_id=:user AND status IN ('ACTIVE','READY')"),{'user':user})
    from app.discovery.store import prioritizes_current_search
    prioritize=prioritizes_current_search(state)
    session_metadata={'seed':str(state['seed'])}
    if prioritize:session_metadata['prioritize_current_search']=True
    key=uuid4()
    created=(await db.execute(text('''INSERT INTO discovery_sessions(id,user_id,category,feed_revision,intent,candidate_ids,result_kind)
      VALUES(:id,:user,:category,:revision,CAST(:intent AS jsonb),:candidates,:metadata) RETURNING *'''),
      {'id':key,'user':user,'category':state['intent']['category'],'revision':revision,'intent':json.dumps(state['intent']),'candidates':state['candidate_ids'],'metadata':json.dumps(session_metadata)})).mappings().one()
    # A narrower answer to a discriminating question retains compatible evidence.
    # Explicit reset/new seed, changed direction, completed searches and legacy rows do not inherit.
    selected=None
    if prior and prior['status'] in ('ACTIVE','READY') and metadata(prior).get('seed')==str(state['seed']) and is_refinement(DiscoveryIntent.model_validate(prior['intent']),DiscoveryIntent.model_validate(state['intent'])):
        if prioritize:
            from app.discovery.genres import genre_id
            same_genres={genre_id(g) for g in prior['intent'].get('genres',[])}=={genre_id(g) for g in state['intent'].get('genres',[])}
        else:
            same_genres=True
        inherit=same_genres and bool(metadata(prior).get('prioritize_current_search'))==prioritize
    else:
        inherit=False
    if inherit:
        settings=get_settings()
        from app.discovery.store import effective_intent,preferences
        narrowed=effective_intent(DiscoveryIntent.model_validate(state['intent']),await preferences(db,user))
        inherited=(await db.execute(text('SELECT content_id FROM discovery_session_decisions WHERE user_id=:user AND session_id=:old'),{'user':user,'old':prior['id']})).scalars().all()
        inherited_set=set(map(str,inherited));creation=dict(created)
        if inherited and current_policy().compatibility_version=='compatibility-v2':
            corpus=await ranking_cards(db,intent=narrowed.model_copy(update={'max_minutes':None,'min_year':None,'max_year':None,'min_public_rating':None}))
            creation['_ranking_corpus']=corpus
            inheritance_cards=[c for c in corpus if c['id'] in inherited_set]
        else:inheritance_cards=await ranking_cards(db,ids=inherited,intent=narrowed)
        compatible=[UUID(c['id']) for c in inheritance_cards if hard_match(c,narrowed,settings.discovery_region,settings.discovery_availability_max_days)]
        if compatible:
            await db.execute(text('''INSERT INTO discovery_session_decisions(user_id,session_id,content_id,decision_kind,request_id,confirmed_at)
              SELECT user_id,:new,content_id,decision_kind,request_id,confirmed_at FROM discovery_session_decisions WHERE user_id=:user AND session_id=:old AND content_id=ANY(:ids)'''),{'new':key,'user':user,'old':prior['id'],'ids':compatible})
            selected=await select_final(db,creation,advance_stability=False,history_bootstrap=current_policy().compatibility_version=='compatibility-v2')
    if selected is None and current_policy().compatibility_version=='compatibility-v2':selected=await select_final(db,dict(created),history_bootstrap=True)
    result=await public(db,selected if selected is not None else {**dict(created),'_decision_count':0})
    if commit:await db.commit()
    return result


def validate_catalog(row,entries):
    s=get_settings()
    if not entries or not hard_match(entries[0][1],DiscoveryIntent.model_validate(row['intent']),s.discovery_region,s.discovery_availability_max_days):
        raise HTTPException(409,detail={'code':'session_constraints_changed'})

async def validate_decision(db,user,session_id,content_id,*,catalog=True,locked_row=None):
    from app.discovery.timing import span
    with span('session_lock'):row=locked_row if locked_row is not None else await read(db,user,session_id,lock=True)
    if row['user_id']!=user or row['id']!=session_id:raise HTTPException(404,detail={'code':'session_not_found'})
    if row['status'] not in ('ACTIVE','READY','SUPERSEDED'):raise HTTPException(409,detail={'code':'session_closed'})
    if content_id not in row['candidate_ids']:raise HTTPException(422,detail={'code':'content_outside_session'})
    if catalog:validate_catalog(row,await catalog_cards(db,[content_id]))
    return row


async def select_final(db,row,*,advance_stability=False,history_bootstrap=False):
    from app.discovery.adaptive import readiness,Policy
    cards,ranked,decisions,intent=await ranked_candidates(db,row)
    policy=current_policy()
    from app.discovery.timing import span
    prior=metadata(row)
    with span('readiness'):progress=readiness(decisions,cards,ranked,intent,prior.get('readiness'),policy,feature_by_id=row['_features'],advance_stability=advance_stability,history_bootstrap=history_bootstrap)
    chosen=ranked[:3]
    if policy.compatibility_version=='compatibility-v2':chosen=[c for c in ranked if c['id'] in progress['supported_proposal_ids']][:3]
    elif policy.mode=='candidate-support-v2':chosen=[c for c in chosen if c['id'] in progress['supported_proposal_ids']]
    envelope={'version':'compatibility-v2' if policy.compatibility_version=='compatibility-v2' else 'adaptive-v1','seed':prior.get('seed'),'readiness':progress,'explanations':{c['id']:c['affinity'] for c in chosen}}
    if prior.get('prioritize_current_search') is True:envelope['prioritize_current_search']=True
    status='SUPERSEDED' if row['status']=='SUPERSEDED' else 'READY' if progress['ready'] else 'ACTIVE'
    updated=(await db.execute(text("""UPDATE discovery_sessions SET final_ids=:ids,result_kind=:kind,status=:status,updated_at=clock_timestamp()
      WHERE id=:id AND user_id=:user RETURNING *,
      (SELECT count(*) FROM discovery_session_decisions WHERE session_id=:id AND user_id=:user) _decision_count"""),
      {'id':row['id'],'user':row['user_id'],'ids':[UUID(c['id']) for c in chosen],'kind':json.dumps(envelope),'status':status})).mappings().one()
    return {**dict(updated),'_excluded_ids':row['_excluded_ids'],'_validated_progress':progress,'_effective_intent':intent,'_validated_at':row['_validated_at'],'_current_revision':row['_current_revision'],**({'_ranked_affinity':row['_ranked_affinity']} if '_ranked_affinity' in row else {})}

async def attach(db,row,content_id,kind,request_id,*,advance_stability=True):
    # A consumed judgment does not erase the independent interest axis recorded for this search.
    # The owned upsert and its authoritative signals share one statement. A
    # data-modifying CTE is read through RETURNING, not the stale table snapshot.
    row['_pending_decision']=(content_id,kind,request_id)
    updated=await select_final(db,row,advance_stability=advance_stability)
    return await public(db,updated)


async def finish(db,user,session_id,choice=None):
    await require_ready(db)
    await db.execute(text('SELECT id FROM profiles WHERE id=:user FOR UPDATE'),{'user':user})
    row=await read(db,user,session_id,lock=True,snapshot=True)
    if row['status'] not in ('ACTIVE','READY','CHOSEN'):raise HTTPException(409,detail={'code':'session_closed'})
    if row['status']=='CHOSEN':
        if choice and row['chosen_content_id']!=choice:raise HTTPException(409,detail={'code':'choice_already_confirmed'})
        result=await public(db,row);await db.commit();return result
    revision=await db.scalar(text('SELECT feed_revision FROM discovery_states WHERE user_id=:user FOR UPDATE'),{'user':user})
    if revision!=row['feed_revision']:raise HTTPException(409,detail={'code':'stale_feed'})
    validated={};view=None;frozen_kind=row['result_kind']
    if choice and row['status']=='READY':
        view=await public(db,row,snapshot=validated)
        if not view['presentable']:raise HTTPException(409,detail={'code':'result_obsolete','message':view['result_notice']})
        if (current_policy().mode=='candidate-support-v2' or current_policy().compatibility_version=='compatibility-v2') and str(choice) not in {c['id'] for c in view['final_items']}:
            raise HTTPException(409,detail={'code':'result_obsolete','message':'Questa alternativa non è più sostenuta dalle evidenze.'})
        # Freeze the exact revalidated index shown at confirmation, not a later
        # recomputation of history. Existing JSON envelope needs no migration.
        info=metadata(row)
        info['explanations']={c['id']:c['affinity'] for c in view['final_items']}
        frozen_kind=json.dumps(info)
    if choice:
        if row['chosen_content_id'] and row['chosen_content_id']!=choice:raise HTTPException(409,detail={'code':'choice_already_confirmed'})
        if choice not in row['candidate_ids'] and choice not in row['final_ids']:raise HTTPException(422,detail={'code':'content_outside_session'})
        # READY's owned, freshly revalidated view already checked consumption,
        # session rejection and current hard constraints under these locks.
        # Legacy manual choices outside that view retain their eligibility check.
        if view is None or str(choice) not in {c['id'] for c in view['final_items']}:
            validated.pop('_catalog_entries',None) # Manual legacy choice may add a different poster.
            s=get_settings();cards=await catalog_cards(db,[choice])
            from app.discovery.consumption import consumed_sql
            excluded=row['_excluded_ids']
            from app.discovery.store import effective_intent,preferences
            current_intent=effective_intent(DiscoveryIntent.model_validate(row['intent']),await preferences(db,user))
            if choice in excluded or not cards or not hard_match(cards[0][1],current_intent,s.discovery_region,s.discovery_availability_max_days):
                raise HTTPException(409,detail={'code':'choice_no_longer_eligible'})
        updated=(await db.execute(text("UPDATE discovery_sessions SET status='CHOSEN',chosen_content_id=:choice,final_ids=:final_ids,result_kind=:kind,updated_at=clock_timestamp() WHERE id=:id AND user_id=:user RETURNING *"),{'id':session_id,'user':user,'choice':choice,'kind':frozen_kind,'final_ids':[choice,*[c for c in row['final_ids'] if c!=choice]][:3]})).mappings().one()
        row={**dict(updated),**{k:row[k] for k in ('_decision_count','_excluded_ids')},**validated}
        result=await public(db,row);await db.commit();return result
    else:await select_final(db,row)
    result=await public(db,await read(db,user,session_id));await db.commit();return result
