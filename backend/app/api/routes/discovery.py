import json
from uuid import UUID,uuid4
from fastapi import APIRouter,Depends,HTTPException,Query,Header
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession
from app.api.deps import current_user,verified_user_id
from app.models.entities import Profile
from app.db import get_db
from app.config.settings import get_settings
from app.discovery import store
from app.discovery.timing import span,timings
from time import perf_counter
from app.discovery.ai import converse,redact,model_configuration
from app.discovery.catalog import vocabulary,catalog_cards
from app.discovery.contracts import DiscoveryIntent,DurablePreferences,IntentUpdate,SearchReset,ChatRequest,ChatOperation

router=APIRouter(prefix='/discovery',tags=['discovery'])
_terms_diagnostics_left=50
async def validate_generated_terms(db,value,retained=None):
    global _terms_diagnostics_left
    try:await store.validate_terms(db,value,retained=retained)
    except HTTPException as error:
        if error.status_code!=422:raise
        reason=error.detail.get('code') if isinstance(error.detail,dict) else 'invalid_terms'
        if reason not in {'unknown_genre','unknown_platform','conflicting_genres'}:reason='invalid_terms'
        if _terms_diagnostics_left>0:
            _terms_diagnostics_left-=1
            from app.discovery.timing import request_identity
            __import__('logging').getLogger('uvicorn.error').warning('GAAS_AI_TERMS_REJECTED request=%s reason=%s',request_identity.get(),reason)
        raise HTTPException(502,detail={'code':'ai_invalid_response','reason':reason}) from None



@router.get('/for-you')
async def for_you(category:str|None=Query(default=None,pattern='^(movie|tv)$'),user_id:UUID=Depends(verified_user_id),db:AsyncSession=Depends(get_db)):
    from app.discovery.curation import for_you as curate
    # Ranking projection and final card hydration share one current snapshot.
    # verified_user_id performs Auth verification without using this DB session.
    await db.execute(text('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY'))
    await store.require_ready(db)
    return await curate(db,user_id,category=category)


@router.get('/config')
async def config(user:Profile=Depends(current_user),db:AsyncSession=Depends(get_db)):
    return await configuration(db,user.id)


async def configuration(db,user_id,remaining=None):
    settings=get_settings(); capabilities=await store.capabilities(db);ready=capabilities['ready']
    from app.discovery.quota import used as super_used
    used=0 if remaining is not None else await super_used(db,user_id,capabilities['guided_ready'])
    return {'ready':ready,'guided_ready':capabilities['guided_ready'],'chat_operations_enabled':settings.discovery_chat_operations_enabled,'ai_ready':bool(ready and model_configuration(settings)[0]),
      'language':settings.discovery_language,'region':settings.discovery_region,
      'preferred_platform_ids':[str(value) for value in (await store.preferences(db,user_id)).platform_ids] if ready else [],
      'remaining_super_likes':remaining if remaining is not None else max(0,2-used),
      'vocabulary':await vocabulary(db) if ready else {'genres':[],'platforms':[]}}


@router.get('/bootstrap')
async def bootstrap(user_id:UUID=Depends(verified_user_id),db:AsyncSession=Depends(get_db),include_session:bool=True):
    from app.discovery.feed_page import page as fast_page
    if not await store.schema_ready(db):
        return {'config':await configuration(db,user_id),'state':None,'page':None}
    try:
        state,page,remaining=await fast_page(db,user_id,None,bootstrap=True,commit=False)
    except HTTPException as failure:
        if failure.detail!={'code':'discovery_not_initialized'}:raise
        await store.state(db,user_id)
        state,page,remaining=await fast_page(db,user_id,None,bootstrap=True,commit=False)
    config=await configuration(db,user_id,remaining)
    from app.discovery.guided import current_public,current_reference
    session=await current_public(db,user_id,state['feed_revision']) if include_session and config['guided_ready'] else None
    reference=await current_reference(db,user_id,state['feed_revision']) if not include_session and config['guided_ready'] else None
    await db.commit()
    return {'config':config,'state':state,'page':page,'guided_session':session,'session_reference':reference}


@router.get('/state')
async def state(user:Profile=Depends(current_user),db:AsyncSession=Depends(get_db)):
    return store.public_state(await store.state(db,user.id))


@router.put('/intent')
async def intent(payload:IntentUpdate,user:Profile=Depends(current_user),db:AsyncSession=Depends(get_db)):
    previous=await store.state(db,user.id)
    if payload.version!=previous['version']: raise HTTPException(409,detail={'code':'stale_discovery'})
    prefs=await store.preferences(db,user.id)
    from app.discovery.genres import genre_keys
    old_intent=DiscoveryIntent.model_validate(previous['intent'])
    if payload.auto_expand_genres and (payload.intent.category!=old_intent.category or payload.intent.genres):
        raise HTTPException(422,detail={'code':'invalid_genre_expansion'})
    def genre_set(values):return set().union(*(genre_keys(g) for g in values)) if values else set()
    same_search=payload.intent.category==old_intent.category and genre_set(payload.intent.genres)==genre_set(old_intent.genres)
    payload.intent.override_blocked_genres=list(old_intent.override_blocked_genres) if same_search else []
    forbidden=[g for g in prefs.blocked_genres if not any(genre_keys(g)&genre_keys(o) for o in payload.intent.override_blocked_genres)]
    if any(genre_keys(g)&genre_keys(b) for g in payload.intent.genres for b in forbidden):raise HTTPException(409,detail={'code':'permanent_exclusion_conflict'})
    if not payload.refresh and payload.intent==DiscoveryIntent.model_validate(previous['intent']):return store.public_state(previous)
    history=[*previous['conversation'],*([{'role':'assistant','content':'Altre proposte con gli stessi criteri.'}] if payload.refresh else [])]
    updated=await store.update(db,user.id,previous,payload.intent.model_dump(mode='json'),history,reset=payload.refresh,skip_seen=payload.refresh,include_current_search_decisions=payload.auto_expand_genres)
    await db.commit()
    if payload.auto_expand_genres:return {'state':store.public_state(updated),'operation':'auto_expand_genres'}
    return store.public_state(updated)


@router.post('/reset')
async def reset(payload:SearchReset,user:Profile=Depends(current_user),db:AsyncSession=Depends(get_db)):
    previous=await store.state(db,user.id)
    if payload.version!=previous['version']: raise HTTPException(409,detail={'code':'stale_discovery'})
    if payload.start_with_criteria:
        # The entry action explicitly promises a Match based on this search alone.
        personalization = 'current_search' if payload.intent.personalization == 'explore' else payload.intent.personalization
        requested = payload.intent.model_copy(update={
            'override_blocked_genres': [], 'excluded_content_ids': [], 'rejected_proposal_ids': [],
            'platform_required': bool(payload.intent.platform_ids), 'personalization': personalization,
        })
        prefs = await store.preferences(db,user.id)
        from app.discovery.genres import genre_keys
        if any(genre_keys(genre)&genre_keys(blocked) for genre in requested.genres for blocked in prefs.blocked_genres):
            raise HTTPException(409,detail={'code':'permanent_exclusion_conflict'})
        message = ('Nuova ricerca senza usare i tuoi gusti. Le esclusioni del Profilo restano attive.'
                   if requested.personalization == 'current_search' else 'Nuova ricerca per stasera.')
    else:
        requested = DiscoveryIntent(category=payload.intent.category,platform_ids=(await store.preferences(db,user.id)).platform_ids)
        message = 'Nuova ricerca basata sui tuoi gusti. Le ricerche precedenti restano nella conversazione.'
    updated=await store.update(db,user.id,previous,requested.model_dump(mode='json'),
        [*previous['conversation'],{'role':'assistant','content':message,**({'search_start':True} if payload.start_with_criteria else {})}],
        reset=True,clear_match_rejections=True)
    await db.commit();return store.public_state(updated)


@router.get('/feed')
async def feed(revision:int=Query(ge=0),offset:int=Query(default=0,ge=0,le=10000),limit:int=Query(default=20,ge=1,le=40),user_id:UUID=Depends(verified_user_id),db:AsyncSession=Depends(get_db)):
    from app.discovery.feed_page import page
    return await page(db,user_id,revision,offset,limit)


@router.get('/preferences')
async def preferences(user:Profile=Depends(current_user),db:AsyncSession=Depends(get_db)):
    await store.require_ready(db);return await store.preferences(db,user.id)


@router.put('/preferences')
async def save_preferences(payload:DurablePreferences,user:Profile=Depends(current_user),db:AsyncSession=Depends(get_db),x_discovery_version:int|None=Header(default=None),x_preferences_version:str|None=Header(default=None)):
    previous=await store.state(db,user.id)
    current=await store.preferences(db,user.id)
    await store.validate_terms(db,payload,retained=current)
    from app.discovery.genres import equivalent_preferences
    from app.discovery.signals import preference_revision
    if isinstance(x_preferences_version,str) and x_preferences_version!=preference_revision(current):raise HTTPException(409,detail={'code':'stale_preferences'})
    if equivalent_preferences(payload,current):
        pending=[m for m in previous['conversation'] if m.get('preference_proposal') and not m.get('proposal_status')]
        if pending and equivalent_preferences(DurablePreferences.model_validate(pending[-1]['preference_proposal']),payload):
            if isinstance(x_discovery_version,int) and x_discovery_version!=previous['version']:raise HTTPException(409,detail={'code':'stale_discovery'})
            history=[dict(m,proposal_status='accepted') if m in pending else dict(m) for m in previous['conversation']]
            updated=await store.update(db,user.id,previous,previous['intent'],history,recompute=False);await db.commit()
            return {'preferences':payload,'state':store.public_state(updated)}
        return {'preferences':payload,'state':store.public_state(previous)}
    if isinstance(x_discovery_version,int):
        if x_discovery_version!=previous['version']:raise HTTPException(409,detail={'code':'stale_discovery'})
        pending=[m for m in previous['conversation'] if m.get('preference_proposal') and not m.get('proposal_status')]
        if not pending or not equivalent_preferences(DurablePreferences.model_validate(pending[-1]['preference_proposal']),payload):raise HTTPException(409,detail={'code':'stale_preference_proposal'})
    await db.execute(text('''INSERT INTO user_preferences(id,user_id,discovery_settings) VALUES(:id,:user,CAST(:settings AS jsonb))
      ON CONFLICT(user_id) DO UPDATE SET discovery_settings=EXCLUDED.discovery_settings,updated_at=now()'''),{'id':uuid4(),'user':user.id,'settings':json.dumps(payload.model_dump(mode='json'))})
    db.info.setdefault('gaas_preferences',{})[str(user.id)]=payload.model_copy(deep=True)
    history=[dict(entry,proposal_status='accepted' if equivalent_preferences(DurablePreferences.model_validate(entry['preference_proposal']),payload) else 'superseded') if entry.get('preference_proposal') and not entry.get('proposal_status') else dict(entry) for entry in previous['conversation']]
    history.append({'role':'assistant','content':'Preferenze permanenti aggiornate e confermate dall’utente.'})
    next_intent=dict(previous['intent'])
    for field in ('min_year','max_year','min_public_rating'):
        if field not in previous['intent'].get('catalog_filter_overrides',[]) and next_intent.get(field)==getattr(current,field):next_intent[field]=getattr(payload,field)
    from app.discovery.genres import genre_keys
    def blocked_keys(values):return set().union(*(genre_keys(g) for g in values)) if values else set()
    if blocked_keys(payload.blocked_genres)!=blocked_keys(current.blocked_genres):next_intent['override_blocked_genres']=[]
    updated=await store.update(db,user.id,previous,next_intent,history)
    await db.commit();return {'preferences':payload,'state':store.public_state(updated)}


def card_context(card):
    return {key:card.get(key) for key in ['id','title','content_type','description','genres','release_date','runtime_minutes','episode_runtime_minutes','series_status','availability']}


def explicit_filter_replacement(message,previous,vocab):
    """Bounded unambiguous grammar; unsupported phrasing still goes to the model."""
    import re
    match=re.fullmatch(r"(?:solo|soltanto)\s+(?:(film|serie(?: tv)?)\s+)?(animazione|animation)\s+(?:sotto|entro|meno di)\s+(\d+)\s*(?:minuti|min)\s*[,;]?\s*(?:unico filtro|e basta|nient'altro)[.!]?",message.strip(),re.I)
    minutes=None
    if match:
        minutes=int(match[3])
        if not 5<=minutes<=360:return None
    else:
        match=re.fullmatch(r"(?:solo|soltanto)\s+(?:(film|serie(?: tv)?)\s+)?(animazione|animation)\s*[,;]?\s*(?:togli|rimuovi|elimina)\s+(?:tutti\s+)?(?:gli\s+)?altri filtri[.!]?",message.strip(),re.I)
        if not match:return None
    from app.discovery.genres import matching_name
    genre=matching_name(match[2],vocab['genres'])
    if not genre:return None
    category='tv' if match[1] and match[1].lower().startswith('serie') else 'movie' if match[1] else previous['category']
    return DiscoveryIntent(category=category,genres=[genre],max_minutes=minutes)


from app.discovery import chat_operations as chat_ops

@router.post('/chat')
async def chat(payload:ChatRequest,user:Profile=Depends(current_user),db:AsyncSession=Depends(get_db),include_feed:bool=False):
    owner=user.id  # ORM instances may expire when preparation releases its transaction.
    if not get_settings().discovery_chat_operations_enabled:
        return await _chat_impl(payload,owner,db,include_feed=include_feed)
    if payload.request_id is None:raise HTTPException(409,detail={'code':'chat_reload_required'})
    lease=None
    try:
        previous=await store.state(db,owner)
        lease=await chat_ops.claim(db,owner,payload,previous['version'])
        if lease.response is not None:return {**lease.response,'operation_replayed':True}
        return await _chat_impl(payload,owner,db,lease,previous,include_feed=include_feed)
    except BaseException as error:
        await db.rollback()
        detail=error.detail if isinstance(error,HTTPException) else None
        code=detail.get('code') if isinstance(detail,dict) else None
        if code in ('unknown_card_context','invalid_catalog_filters','conflicting_catalog_filters','conflicting_genres'):
            import logging
            from app.discovery.timing import request_identity
            logging.getLogger('uvicorn.error').info('GAAS_CHAT_REJECTED request=%s code=%s',request_identity.get(),code)
        if lease and lease.response is None:
            import asyncio,logging
            try:await asyncio.shield(chat_ops.failed(db.bind,lease,error))
            except Exception:logging.getLogger('uvicorn.error').warning('GAAS_CHAT_CLEANUP_UNAVAILABLE')
        raise

@router.get('/chat/requests/{request_id}')
async def chat_receipt(request_id:UUID,owner:UUID=Depends(verified_user_id),db:AsyncSession=Depends(get_db)):
    if not get_settings().discovery_chat_operations_enabled:raise HTTPException(503,detail={'code':'chat_migration_required'})
    return await chat_ops.read(db,owner,request_id)

@router.post('/chat/requests/{request_id}/release')
async def release_chat(request_id:UUID,owner:UUID=Depends(verified_user_id),db:AsyncSession=Depends(get_db)):
    if not get_settings().discovery_chat_operations_enabled:raise HTTPException(503,detail={'code':'chat_migration_required'})
    return await chat_ops.release(db,owner,request_id)

@router.post('/chat/requests/{request_id}/cancel')
async def cancel_chat(request_id:UUID,payload:ChatRequest,owner:UUID=Depends(verified_user_id),db:AsyncSession=Depends(get_db)):
    if not get_settings().discovery_chat_operations_enabled:raise HTTPException(503,detail={'code':'chat_migration_required'})
    return await chat_ops.cancel(db,owner,request_id,payload)

async def _chat_impl(payload,owner,db,lease=None,previous=None,*,include_feed=False):
    preparation_started=perf_counter()
    previous=previous or await store.state(db,owner)
    if payload.version!=previous['version']:raise HTTPException(409,detail={'code':'stale_discovery'})
    if lease is None:
        acquired=await db.scalar(text('SELECT pg_try_advisory_xact_lock(hashtextextended(:user,731))'),{'user':str(owner)})
        if not acquired:raise HTTPException(409,detail={'code':'chat_busy','message':'Una richiesta AI è già in corso per questo account. Nessun reinvio automatico.'})
    import re
    from app.discovery.chat_focus import (applied_search_summary,exception_reply,explicit_search,
        explicit_duration_refinement,explicit_genre_refinement,plan,unsupported_genre_change)
    prefs=await store.preferences(db,owner);vocab=await vocabulary(db)
    exception_operation,granted=exception_reply(payload.message,previous,prefs)
    selected=None;proposed=[]
    new_search=bool(re.match(r'^nuova ricerca\b',payload.message.strip(),re.I))
    independent=payload.focus=='independent' or new_search
    changed_direction=bool(re.match(r'^(?:(?:vorrei )?cambiare direzione|cambio direzione|(?:voglio )?camb(?:ia|iamo|iare) genere)\b',payload.message.strip(),re.I))
    title_scope=payload.focus=='title' and not changed_direction and not independent
    ids=[] if independent or changed_direction or exception_operation else list(dict.fromkeys([*payload.proposed_content_ids,*([payload.selected_content_id] if payload.selected_content_id else [])]))
    # Context IDs must belong to this user's current candidate snapshot/seen cards.
    permitted=set(previous['candidate_ids'])|set(previous['seen_ids'])
    if any(value not in permitted for value in ids):raise HTTPException(422,detail={'code':'unknown_card_context'})
    for _,card in await catalog_cards(db,ids):
        if str(payload.selected_content_id)==card['id']:selected=card_context(card)
        elif len(proposed)<5:proposed.append({'id':card['id'],'title':card['title']})
    from app.discovery.search import initial_context,execute_lookup
    import asyncio
    history_start=next((i for i in range(len(previous['conversation'])-1,-1,-1) if previous['conversation'][i].get('search_start')),0)
    search_conversation=previous['conversation'][history_start:]
    model_intent=DiscoveryIntent(category=previous['intent']['category']).model_dump(mode='json') if independent else previous['intent']
    replacement=explicit_filter_replacement(payload.message,model_intent,vocab) or explicit_search(payload.message,model_intent,vocab)
    refinement=explicit_duration_refinement(payload.message,model_intent) if not independent and selected is None else None
    genre_refinement=explicit_genre_refinement(payload.message,model_intent,vocab) if selected is None and not title_scope and not payload.resolve_focus_request_id else None
    from app.discovery.catalog_filters import chat_filter_operation
    # A range mentioned in a question about an attached title is not itself
    # permission to change the search. Let the contextual interpreter decide.
    filter_source=model_intent if new_search else previous['intent']
    filter_operation=chat_filter_operation(payload.message,filter_source,prefs,genres=vocab['genres']) if selected is None and not exception_operation else None
    focus_operation,focus_question=plan(payload,previous,selected,vocab)
    pending_proposal=any(m.get('preference_proposal') and not m.get('proposal_status') for m in previous['conversation'])
    decline=pending_proposal and re.fullmatch(r"(?:rifiuto|annulla) (?:questa|la) proposta[.!]?",payload.message.strip(),re.I)
    if exception_operation:
        operation=exception_operation;usage={'provider':'rules','model':'genre-exception-v1','input_tokens':0,'output_tokens':0};retrieval={}
    elif filter_operation:
        operation=filter_operation;usage={'provider':'rules','model':'catalog-filters-v1','input_tokens':0,'output_tokens':0};retrieval={}
    elif focus_operation:
        operation=focus_operation;usage={'provider':'rules','model':'focus-v1','input_tokens':0,'output_tokens':0};retrieval={}
    elif decline:
        operation=ChatOperation(operation='decline_preference',assistant_message='Proposta annullata. I tuoi gusti e la ricerca restano invariati.')
        usage={'provider':'rules','model':'explicit-consent-v1','input_tokens':0,'output_tokens':0};retrieval={}
    elif refinement:
        operation=ChatOperation(operation='update_intent',assistant_message='Mantengo la ricerca e aggiorno soltanto la durata.',intent=refinement)
        usage={'provider':'rules','model':'explicit-duration-v1','input_tokens':0,'output_tokens':0};retrieval={}
    elif genre_refinement:
        operation=ChatOperation(operation='update_intent',assistant_message='Cambio genere e mantengo gli altri criteri della ricerca.',intent=genre_refinement)
        usage={'provider':'rules','model':'explicit-genre-v1','input_tokens':0,'output_tokens':0};retrieval={}
    elif replacement:
        operation=ChatOperation(operation='update_intent',assistant_message='Cerco con questi soli criteri.',intent=replacement)
        usage={'provider':'rules','model':'explicit-filter-v1','input_tokens':0,'output_tokens':0}
        retrieval={}
    else:
        try:
            async with asyncio.timeout(35):
                retrieval=await initial_context(db,payload.message,model_intent,owner,vocab)
                retrieval['focus']='independent' if independent or changed_direction else payload.focus or 'auto'
                saved_refs=[] if independent else next((m.get('catalog_references') for m in reversed(search_conversation) if m.get('catalog_references')),[])
                retrieval['previous_references']=saved_refs
                record=timings.get()
                if record is not None:record['prepare']=(perf_counter()-preparation_started)*1000
                if lease:await chat_ops.before_model(db,lease)
                operation,usage=await converse(payload.message,[] if independent else search_conversation,model_intent,prefs.model_dump(mode='json'),vocab,selected,proposed,retrieval)
                if operation.operation=='lookup':
                    if operation.lookup.action=='candidates' and not operation.lookup.intent:
                        operation.lookup.intent=operation.intent or DiscoveryIntent.model_validate(previous['intent'])
                    if operation.lookup.intent:await validate_generated_terms(db,operation.lookup.intent)
                    retrieval=await execute_lookup(db,operation.lookup,owner,before_external=db.rollback) if lease else await execute_lookup(db,operation.lookup,owner)
                    if lease:await chat_ops.before_model(db,lease)
                    retrieval['focus']='independent' if independent or changed_direction else payload.focus or 'auto'
                    operation,second_usage=await converse(payload.message,[] if independent else previous['conversation'],model_intent,prefs.model_dump(mode='json'),vocab,selected,proposed,retrieval,False)
                    usage={'provider':usage['provider'],'model':usage['model'],'steps':2,'input_tokens':(usage.get('input_tokens') or 0)+(second_usage.get('input_tokens') or 0),'output_tokens':(usage.get('output_tokens') or 0)+(second_usage.get('output_tokens') or 0)}
        except TimeoutError:raise HTTPException(504,detail={'code':'ai_timeout'}) from None
    record=timings.get()
    if record is not None:
        record['interpret']=(perf_counter()-preparation_started)*1000-record.get('gemini',0)-record.get('llm',0)
    if lease:await chat_ops.before_apply(db,lease)
    if operation.preference_proposal:await validate_generated_terms(db,operation.preference_proposal,retained=prefs)
    next_intent=operation.intent.model_dump(mode='json') if operation.operation=='update_intent' else previous['intent']
    parsed=DiscoveryIntent.model_validate(next_intent)
    refs=retrieval.get('references') or []
    if operation.operation=='update_intent' and len(refs)==1 and re.search(r'(?i)pi[uù] breve|pi[uù] corto|meno lungo',payload.message):
        duration=refs[0].get('runtime_minutes') if parsed.category=='movie' else refs[0].get('episode_runtime_minutes')
        if isinstance(duration,int) and duration>5:parsed.max_minutes=min(parsed.max_minutes or 360,duration-1)
    previous_intent=DiscoveryIntent.model_validate(previous['intent'])
    if operation.operation=='update_intent':
        if previous_intent.personalization=='current_search' and not new_search:
            parsed.personalization='current_search'
        elif parsed.personalization=='current_search':
            parsed.personalization='usual' if new_search else previous_intent.personalization
        parsed.override_blocked_genres=[]
        await validate_generated_terms(db,parsed,retained=previous_intent)
        reference_genres=refs[0].get('genres',[]) if len(refs)==1 else []
        if usage.get('provider')!='rules' and not selected and not title_scope and unsupported_genre_change(
            payload.message,DiscoveryIntent.model_validate(model_intent),parsed,vocab,reference_genres
        ):
            operation=ChatOperation(operation='clarify',assistant_message='Quale genere vuoi cercare? Tengo i criteri attuali finché non me lo confermi.')
            parsed=previous_intent.model_copy(deep=True)
            refs=[]
    from app.discovery.genres import genre_keys,genre_id
    same_genres={genre_id(g) for g in parsed.genres}=={genre_id(g) for g in previous_intent.genres}
    same_direction=parsed.category==previous_intent.category and same_genres
    same_search=(not independent or (filter_operation is not None and not new_search)) and replacement is None and same_direction
    changed_chat_genre=(operation.operation=='update_intent' and bool(parsed.genres) and not same_genres
                        and selected is None and not title_scope and not payload.resolve_focus_request_id)
    inherited=previous_intent.override_blocked_genres if same_search else []
    parsed.override_blocked_genres=list(dict.fromkeys([*inherited,*granted]))
    conflict={b for b in prefs.blocked_genres if any(genre_keys(g)&genre_keys(b) for g in parsed.genres) and not any(genre_keys(o)&genre_keys(b) for o in parsed.override_blocked_genres)} if operation.operation=='update_intent' else set()
    changed=operation.operation=='more' or (operation.operation=='update_intent' and parsed!=previous_intent)
    next_intent=parsed.model_dump(mode='json') if operation.operation=='update_intent' else previous['intent']
    assistant=operation.assistant_message
    if operation.operation=='update_intent' and (changed or parsed.genres):
        assistant=applied_search_summary(store.catalog_preferences(parsed,prefs))
    elif changed:
        if re.search(r'(?i)(ho (aggiornat|salvat|modificat|filtrat|impostat)|proposte.{0,20}aggiornat|ecco.{0,30}(altre|nuove|proposte))',assistant):
            assistant=' '.join(re.findall(r'[^.!?]*\?',assistant)).strip() or 'Ho raccolto i criteri; le proposte appariranno dopo il caricamento del Feed.'
    history=[dict(entry,proposal_status='superseded') if operation.preference_proposal and entry.get('preference_proposal') and not entry.get('proposal_status') else dict(entry) for entry in previous['conversation']]
    if operation.operation=='decline_preference':
        history=[dict(entry,proposal_status='declined') if entry.get('preference_proposal') and not entry.get('proposal_status') else entry for entry in history]
    operation_id=str(payload.request_id or uuid4())
    assistant_entry={'id':operation_id+':assistant','operation_id':operation_id,'role':'assistant','content':assistant}
    if focus_question:assistant_entry['focus_question']=focus_question
    if conflict:
        changed=False;next_intent=previous['intent']
        from app.discovery.genres import genre_label
        genres=sorted(conflict)
        assistant='Hai escluso '+', '.join(genre_label(g) for g in genres)+'. Vuoi fare un’eccezione solo per questa ricerca?'
        operation=ChatOperation(operation='clarify',assistant_message=assistant)
        assistant_entry.update(content=assistant,constraint_conflict=genres,
            genre_exception={'genres':genres,'version':previous['version']+1,'intent':parsed.model_dump(mode='json')})
    elif operation.operation=='clarify' and operation.exception_genres:
        assistant='Dimmi quale genere cerchi e con quali criteri. Prima di applicare un’eccezione ti chiederò conferma.'
        assistant_entry['content']=assistant
    if refs:assistant_entry['catalog_references']=refs[:6]
    if operation.preference_proposal:assistant_entry['preference_proposal']=operation.preference_proposal.model_dump(mode='json')
    conversation=[*history,{'id':operation_id+':user','operation_id':operation_id,'role':'user','content':redact(payload.message)},assistant_entry]
    # No account lock/connection is held across the model. Acquire in the same
    # order as decisions before updating state and creating the new session.
    bundled=include_feed and changed
    if bundled:
        with span('chat_user_lock'):await db.execute(text('SELECT id FROM profiles WHERE id=:user FOR UPDATE'),{'user':owner})
    with span('chat_intent'):
        updated=await store.update(db,owner,previous,next_intent,conversation,recompute=changed,reset=operation.operation=='more',skip_seen=operation.operation=='more',prioritize_current_search=changed_chat_genre and changed)
    response={'state':store.public_state(updated),'operation':operation.operation,'preference_proposal':operation.preference_proposal.model_dump(mode='json') if operation.preference_proposal else None,
      'usage':usage,'feed_updated':changed,'assistant_message':assistant,'request_id':operation_id,'focus_question':focus_question}
    if bundled:
        from app.discovery.feed_page import page as fresh_page
        from app.discovery import guided
        with span('chat_session'):
            response['guided_session']=await guided.start(db,owner,updated['feed_revision'],locked_state=updated,commit=False)
        with span('chat_feed'):
            response['page']=await fresh_page(db,owner,updated['feed_revision'],commit=False)
    if lease:await chat_ops.complete(db,lease,response)
    with span('commit'):await db.commit()
    return response
