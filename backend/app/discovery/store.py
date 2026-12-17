import json
from uuid import uuid4, UUID
from types import SimpleNamespace
from fastapi import HTTPException
from sqlalchemy import text, select
from app.models.entities import UserPreference
from app.discovery.contracts import DiscoveryIntent, DurablePreferences
from app.discovery.catalog import catalog_cards, ranking_cards, vocabulary
from app.discovery.ranking import hard_match, order_candidates
from app.config.settings import get_settings
from app.discovery.genres import matching_name
from weakref import WeakKeyDictionary
from time import monotonic,perf_counter
_capabilities=WeakKeyDictionary()

async def capabilities(db):
    engine=db.bind;cached=_capabilities.get(engine)
    if cached and cached[0]>monotonic():return cached[1]
    row=(await db.execute(text("SELECT to_regclass('public.discovery_states') IS NOT NULL AND EXISTS(SELECT 1 FROM pg_constraint WHERE conrelid='public.content'::regclass AND conname='content_source_type_external_id_key') ready,to_regclass('public.discovery_sessions') IS NOT NULL AND to_regclass('public.discovery_session_decisions') IS NOT NULL AND to_regclass('public.decision_receipts') IS NOT NULL guided_ready"))).mappings().one()
    result=dict(row);_capabilities[engine]=(monotonic()+30,result);return result


async def schema_ready(db):
    return (await capabilities(db))['ready']


async def require_ready(db):
    if not await schema_ready(db):
        raise HTTPException(503, detail={'code': 'discovery_migration_required', 'message': 'La ricerca integrata attende la migrazione verificata. Il catalogo esistente resta disponibile.'})


async def preferences(db, user_id):
    cache=db.info.setdefault('gaas_preferences',{});key=str(user_id)
    if key not in cache:
        from app.discovery.signals import declared_from_row
        row=(await db.execute(text('SELECT discovery_settings,genre_weights,preferred_types FROM user_preferences WHERE user_id=:user'),{'user':user_id})).mappings().first()
        cache[key]=declared_from_row(row,await vocabulary(db))
    return cache[key].model_copy(deep=True)



async def validate_terms(db, intent_or_prefs, retained=None):
    from app.discovery.genres import genre_id,genre_keys
    vocab=await vocabulary(db);known=vocab['genres']
    fields=['genres','exclude_genres','favorite_genres','avoid_genres','blocked_genres','override_blocked_genres']
    for field in fields:
        if not hasattr(intent_or_prefs,field):continue
        allowed=getattr(retained,field,[]) if retained else []
        values=[];seen=set()
        for value in getattr(intent_or_prefs,field):
            match=matching_name(value,known)
            if match is None and value not in allowed:raise HTTPException(422,detail={'code':'unknown_genre','message':'Scegli un genere presente nel catalogo.'})
            key=genre_id(value)
            if key not in seen:values.append(match if match is not None else value);seen.add(key)
        setattr(intent_or_prefs,field,values)
    def conflicts(obj):
        if obj is None:return set()
        positive=getattr(obj,'favorite_genres',getattr(obj,'genres',[]))
        negative=[*getattr(obj,'avoid_genres',getattr(obj,'exclude_genres',[])),*getattr(obj,'blocked_genres',[])]
        return {(genre_id(a),genre_id(b)) for a in positive for b in negative if genre_keys(a)&genre_keys(b)}
    if conflicts(intent_or_prefs)-conflicts(retained):raise HTTPException(422,detail={'code':'conflicting_genres','message':'Un genere è incluso e contemporaneamente evitato o escluso. Rivedi le selezioni.'})
    platform_ids = {row['id'] for row in vocab['platforms']}
    if any(str(value) not in platform_ids for value in intent_or_prefs.platform_ids):
        raise HTTPException(422, detail={'code':'unknown_platform','message':'La piattaforma non ha ancora dati verificati nel catalogo.'})


async def state(db, user_id,commit=True):
    await require_ready(db)
    found=(await db.execute(text('SELECT * FROM discovery_states WHERE user_id=:user'),{'user':user_id})).mappings().first()
    if not found:
        await db.execute(text('''INSERT INTO discovery_states(user_id,seed) VALUES(:user,:seed) ON CONFLICT(user_id) DO NOTHING'''), {'user':user_id,'seed':uuid4()})
    if not found or not found['initialized']:
        found=(await db.execute(text('SELECT * FROM discovery_states WHERE user_id=:user FOR UPDATE'),{'user':user_id})).mappings().one()
    row=dict(found)
    initializing=not row['initialized']
    if initializing:
        prefs = await preferences(db,user_id)
        intent = DiscoveryIntent(category=prefs.categories[0],platform_ids=prefs.platform_ids)
        row['intent'] = intent.model_dump(mode='json')
        row = await update(db,user_id,row,row['intent'],row['conversation'], reset=True)
    if commit and initializing:await db.commit()
    return row


def public_state(row):
    return {key: row[key] for key in ['intent','conversation','version','feed_revision']}


async def decision_status(db,user_id,include_current_search=True):
    scoped="EXISTS(SELECT 1 FROM discovery_session_decisions sd JOIN discovery_sessions ds ON ds.id=sd.session_id AND ds.user_id=sd.user_id JOIN discovery_states current_search ON current_search.user_id=ds.user_id AND current_search.feed_revision=ds.feed_revision WHERE sd.user_id=s.user_id AND sd.content_id=s.content_id AND sd.decision_kind='not_now' AND ds.status IN ('ACTIVE','READY'))" if (await capabilities(db))['guided_ready'] else "s.updated_at>now()-interval '24 hours'"
    if not include_current_search and (await capabilities(db))['guided_ready']:scoped='false'
    from app.discovery.consumption import consumed_sql
    consumed=consumed_sql((await capabilities(db))['guided_ready'])
    rows=(await db.execute(text("""SELECT s.content_id,s.decision_version,
      (s.decision_kind IS DISTINCT FROM 'not_now' OR """+scoped+""" OR w.content_id IS NOT NULL) excluded
      FROM swipes s LEFT JOIN watchlist w ON w.user_id=s.user_id AND w.content_id=s.content_id WHERE s.user_id=:user
      UNION ALL SELECT w.content_id,0,true FROM watchlist w LEFT JOIN swipes s ON s.user_id=w.user_id AND s.content_id=w.content_id
      WHERE w.user_id=:user AND s.id IS NULL UNION SELECT content_id,0,true FROM ("""+consumed+""") consumed_ids"""),{'user':user_id})).mappings().all()
    return {str(row['content_id']):dict(row) for row in rows}


async def candidate_order(db,user_id,intent,seed,seen,skip_seen=False,include_current_search_decisions=False):
    settings=get_settings(); prefs=await preferences(db,user_id)
    from app.discovery.signals import declared_weights
    personalized=intent.personalization=='usual'
    weights=declared_weights(prefs,(await vocabulary(db))['genres']) if personalized else {}
    profile=SimpleNamespace(genre_weights=weights,preferred_types=prefs.categories if personalized else [])
    intent=effective_intent(intent,prefs)
    decided={key for key,value in (await decision_status(db,user_id,include_current_search=include_current_search_decisions)).items() if value['excluded']}
    from app.discovery.signals import derived_weights
    learned={g.casefold():w for g,w in (await derived_weights(db,user_id)).items()} if personalized else {}
    entries=[];seen_ids=set(map(str,seen))
    corpus=await ranking_cards(db,intent=intent)
    from app.discovery.proposal_rejections import excluded_proposals
    rejected=excluded_proposals(corpus,intent)
    for card in corpus:
        if card['id'] in rejected:continue
        if skip_seen and card['id'] in seen_ids:continue
        if card['id'] in decided or not card.get('image_url') or not card.get('title'): continue
        if hard_match(card,intent,settings.discovery_region,settings.discovery_availability_max_days):
            content=SimpleNamespace(**card,moods=[])
            entries.append((content,card))
    from app.discovery.timing import span
    with span('ranking'):return order_candidates(entries,intent,profile,seed,seen,learned)


def prioritizes_current_search(state):
    revision=state['feed_revision']
    return any(entry.get('current_search_priority_revision')==revision for entry in state['conversation'])


async def update(db,user_id,previous,intent,conversation,reset=False,recompute=True,skip_seen=False,include_current_search_decisions=False,clear_match_rejections=False,*,prioritize_current_search=False):
    parsed=DiscoveryIntent.model_validate(intent); await validate_terms(db,parsed,retained=DiscoveryIntent.model_validate(previous['intent']))
    from app.discovery.proposal_rejections import preserve_rejections
    parsed=await preserve_rejections(db,user_id,previous,parsed,refresh=reset and skip_seen and (await capabilities(db))['guided_ready'],clear=clear_match_rejections)
    parsed=catalog_preferences(parsed,await preferences(db,user_id))
    if recompute and conversation:
        old=previous['intent']
        from app.discovery.genres import genre_id
        same_direction=(parsed.category==old['category']
                        and {genre_id(g) for g in parsed.genres}=={genre_id(g) for g in old.get('genres',[])})
        if prioritize_current_search or (same_direction and (not reset or skip_seen) and prioritizes_current_search(previous)):
            # Keep the new setting outside the strict intent contract so an older
            # backend can still read the state and the session.
            conversation=[*conversation[:-1],{**conversation[-1],'current_search_priority_revision':previous['feed_revision']+1}]
    seed=uuid4() if reset else previous['seed']
    candidates=await candidate_order(db,user_id,parsed,seed,previous['seen_ids'],skip_seen,include_current_search_decisions) if recompute else list(map(str,previous['candidate_ids']))
    persist_started=perf_counter()
    result=await db.execute(text('''UPDATE discovery_states SET intent=CAST(:intent AS jsonb),conversation=CAST(:conversation AS jsonb),
      version=version+1,feed_revision=feed_revision+:feed_change,seed=:seed,candidate_ids=:candidates,initialized=true,updated_at=now()
      WHERE user_id=:user AND version=:version RETURNING *'''),{
      'intent':json.dumps(parsed.model_dump(mode='json')),'conversation':json.dumps(conversation),'feed_change':int(recompute),
      'seed':seed,'candidates':[UUID(value) for value in candidates],'user':user_id,'version':previous['version']})
    from app.discovery.timing import timings
    record=timings.get()
    if record is not None:record['persist']=record.get('persist',0)+(perf_counter()-persist_started)*1000
    row=result.mappings().first()
    if not row:
        await db.rollback(); raise HTTPException(409,detail={'code':'stale_discovery','message':'La ricerca è cambiata. Ricarica lo stato prima di riprovare.'})
    return dict(row)


async def page(db,user_id,revision,offset=0,limit=20,row=None):
    row=row or await state(db,user_id,commit=False)
    if revision != row['feed_revision']:
        raise HTTPException(409,detail={'code':'stale_feed','message':'La ricerca è cambiata. Le vecchie pagine non sono più valide.'})
    candidates=row['candidate_ids']; output=[]; position=offset
    statuses=await decision_status(db,user_id)
    decided={key for key,value in statuses.items() if value['excluded']}
    intent=effective_intent(DiscoveryIntent.model_validate(row['intent']),await preferences(db,user_id)); s=get_settings()
    while position<len(candidates) and len(output)<limit:
        # Keep the original cursor (including excluded IDs), but fill a batch
        # with IDs that can still be shown before paying for a catalog round trip.
        end=position;eligible=[]
        while end<len(candidates) and len(eligible)<limit:
            value=candidates[end];end+=1
            if str(value) not in decided:eligible.append(value)
        chunk=candidates[position:end]; entries={card['id']:card for _,card in await catalog_cards(db,eligible)}
        for value in chunk:
            position+=1; card=entries.get(str(value))
            if card and str(value) not in decided and hard_match(card,intent,s.discovery_region,s.discovery_availability_max_days):
                reasons=[]
                if intent.max_minutes: reasons.append(f"Durata verificata: massimo {intent.max_minutes} minuti"+(' per episodio' if intent.category=='tv' else ''))
                if intent.platform_required: reasons.append(f'Disponibilità memorizzata per {s.discovery_region}, nella modalità richiesta')
                if intent.moods: reasons.append('Mood interpretato con euristica generi-v1: '+', '.join(intent.moods))
                card['ai_reason']='. '.join(reasons) or 'Proposta dal catalogo, ordinata usando preferenze ed esplorazione.'
                card['explanation_source']='discovery-v1'
                card['decision_version']=statuses.get(card['id'],{}).get('decision_version',0)
                output.append(card)
            if len(output)==limit: break
    new_seen=list(dict.fromkeys([*row['seen_ids'],*[UUID(card['id']) for card in output]]))[-10000:]
    await db.execute(text('UPDATE discovery_states SET seen_ids=:seen WHERE user_id=:user AND feed_revision=:revision'),{'seen':new_seen,'user':user_id,'revision':revision})
    await db.commit()
    return {'items':output,'revision':revision,'next_offset':position if position<len(candidates) else None,'candidate_count':len(candidates),
      'empty_reason':None if output else ('availability_not_verified' if intent.platform_required else 'filters_too_restrictive' if any([intent.genres,intent.exclude_genres,intent.max_minutes,intent.moods,intent.languages,intent.min_year,intent.max_year,intent.min_public_rating is not None]) else 'catalog_exhausted'),
      'region':s.discovery_region,'language':s.discovery_language,'mood_mapping':'genres-v1','exploration_share':0.2}


def catalog_preferences(intent,prefs):
    values={k:getattr(prefs,k) for k in ('min_year','max_year','min_public_rating') if getattr(intent,k) is None and k not in intent.catalog_filter_overrides}
    try:return DiscoveryIntent.model_validate({**intent.model_dump(mode='json'),**values})
    except ValueError:raise HTTPException(422,detail={'code':'conflicting_catalog_filters','message':'Rivedi gli anni della ricerca e delle preferenze.'}) from None


def effective_intent(intent,prefs):
    intent=catalog_preferences(intent,prefs)
    from app.discovery.genres import genre_keys
    blocked={name for name in prefs.blocked_genres if not any(genre_keys(name)&genre_keys(o) for o in intent.override_blocked_genres)}
    return intent.model_copy(update={'exclude_genres':list(dict.fromkeys([*intent.exclude_genres,*blocked]))})
