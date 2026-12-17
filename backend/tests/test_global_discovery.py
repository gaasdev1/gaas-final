import os,unittest,json
from uuid import uuid4
from datetime import date
from unittest.mock import AsyncMock,patch
from fastapi import HTTPException
from sqlalchemy import text
from app.models.entities import Profile,Content,UserPreference,Genre,ContentGenre
from app.discovery import store
from app.discovery.contracts import DiscoveryIntent,DurablePreferences,ChatOperation,ChatRequest,CatalogLookup,IntentUpdate,SearchReset
from app.api.routes.discovery import chat,save_preferences,reset
from app.discovery.search import initial_context,execute_lookup

@unittest.skipUnless(os.getenv('GAAS_TEST_POSTGRES')=='1','Requires isolated local PostgreSQL')
class GlobalDiscoveryTests(unittest.IsolatedAsyncioTestCase):
 async def asyncSetUp(self):
  from discovery_database import fresh_database
  self.engine,self.sessions=await fresh_database();self.db=self.sessions();self.user=Profile(id=uuid4(),username='TEST_ONLY_GLOBAL',onboarding_completed=True)
  self.db.add(self.user);self.prefs=DurablePreferences(favorite_genres=['Documentario'])
  await self.db.flush()
  await self.db.execute(text('INSERT INTO user_preferences(id,user_id,discovery_settings) VALUES(:id,:user,CAST(:prefs AS jsonb))'),{'id':uuid4(),'user':self.user.id,'prefs':json.dumps(self.prefs.model_dump(mode='json'))})
  self.docs=[uuid4() for _ in range(25)];self.thriller=uuid4();self.dark=uuid4();self.horror=uuid4()
  for i,key in enumerate(self.docs):self.db.add(Content(id=key,type='movie',source='tmdb',external_id=f'TEST_DOC_{i}',title=f'TEST ONLY Documentary {i}',description='Documentario storico',cover_url='https://example.com/test.jpg',release_date=date(1995,1,1),is_adult=False,rating_count=1000))
  for key,kind,title,genre,lang in [(self.thriller,'movie','TEST ONLY Korean thriller','Thriller','ko'),(self.dark,'series','Dark','Drama','de'),(self.horror,'movie','TEST ONLY Horror','Horror','en')]:
   self.db.add(Content(id=key,type=kind,source='tmdb',external_id=str(key),title=title,description=genre+' '+lang,cover_url='https://example.com/test.jpg',release_date=date(2010,1,1),original_language=lang,is_adult=False,rating_count=500))
  genres={name:uuid4() for name in ['Documentario','Thriller','Drama','Horror']}
  self.db.add_all([Genre(id=key,name=name) for name,key in genres.items()]);await self.db.flush()
  self.db.add_all([ContentGenre(content_id=key,genre_id=genres['Documentario']) for key in self.docs])
  for key,name in [(self.thriller,'Thriller'),(self.dark,'Drama'),(self.horror,'Horror')]:self.db.add(ContentGenre(content_id=key,genre_id=genres[name]))
  await self.db.execute(text("INSERT INTO movie_details(content_id,runtime_minutes) SELECT id,90 FROM content WHERE type='movie'"))
  await self.db.execute(text('INSERT INTO series_details(content_id,episode_runtime_minutes) VALUES(:id,50)'),{'id':self.dark})
  await self.db.commit();self.state=await store.state(self.db,self.user.id)
  self.state=await store.update(self.db,self.user.id,self.state,DiscoveryIntent(genres=['Documentario']).model_dump(mode='json'),[]);await self.db.commit()
 async def asyncTearDown(self):await self.db.close();await self.engine.dispose()
 async def ask(self,message,operation,**kwargs):
  state=await store.state(self.db,self.user.id)
  with patch('app.api.routes.discovery.converse',AsyncMock(return_value=(operation,{'provider':'TEST','model':'TEST','input_tokens':1,'output_tokens':1}))) as model:
   result=await chat(ChatRequest(version=state['version'],message=message,**kwargs),self.user,self.db)
  return result,model
 async def test_global_search_and_direction_change_find_content_outside_initial_snapshot(self):
  self.assertNotIn(self.thriller,self.state['candidate_ids'])
  before=await store.preferences(self.db,self.user.id)
  operation=ChatOperation(operation='update_intent',assistant_message='Vuoi una durata precisa?',intent=DiscoveryIntent(genres=['Thriller'],languages=['ko'],personalization='explore'))
  result,model=await self.ask('Vorrei un thriller coreano, diverso dal solito',operation)
  context=model.call_args.args[-1]
  self.assertIn(str(self.thriller),[c['id'] for c in context['candidates']])
  page=await store.page(self.db,self.user.id,result['state']['feed_revision'])
  self.assertEqual([c['id'] for c in page['items']],[str(self.thriller)])
  self.assertEqual(before,await store.preferences(self.db,self.user.id))
 async def test_new_profile_starts_personalized_without_turning_positive_taste_into_a_filter(self):
  other=uuid4();self.db.add(Profile(id=other,username='TEST_ONLY_NEW'));await self.db.flush()
  await self.db.execute(text('INSERT INTO user_preferences(id,user_id,discovery_settings) VALUES(:id,:user,CAST(:prefs AS jsonb))'),{'id':uuid4(),'user':other,'prefs':json.dumps(self.prefs.model_dump(mode='json'))});await self.db.commit()
  state=await store.state(self.db,other)
  self.assertEqual(state['intent']['genres'],[])
  self.assertIn(state['candidate_ids'][0],self.docs);self.assertIn(self.thriller,state['candidate_ids'])
 async def test_named_other_title_uses_global_facts_without_changing_feed(self):
  before=await store.state(self.db,self.user.id)
  result,model=await self.ask('Quanto dura Dark?',ChatOperation(operation='inform',assistant_message='Il catalogo riporta 50 minuti per episodio.'),selected_content_id=self.docs[0])
  refs=model.call_args.args[-1]['references'];self.assertEqual(refs[0]['title'],'Dark');self.assertEqual(refs[0]['episode_runtime_minutes'],50)
  after=await store.state(self.db,self.user.id);self.assertEqual(after['candidate_ids'],before['candidate_ids']);self.assertEqual(after['feed_revision'],before['feed_revision'])
 async def test_card_question_keeps_identity_and_snapshot(self):
  before=await store.state(self.db,self.user.id)
  _,model=await self.ask('Quanto dura questo?',ChatOperation(operation='inform',assistant_message='90 minuti.'),selected_content_id=self.docs[0])
  self.assertEqual(model.call_args.args[5]['id'],str(self.docs[0]))
  self.assertEqual((await store.state(self.db,self.user.id))['feed_revision'],before['feed_revision'])
 async def test_more_uses_unseen_global_candidates_and_preserves_criteria_and_history(self):
  first=await store.page(self.db,self.user.id,self.state['feed_revision'],limit=20)
  result,_=await self.ask('Altre proposte con gli stessi criteri',ChatOperation(operation='more',assistant_message='Ecco altre proposte con gli stessi criteri.'))
  page=await store.page(self.db,self.user.id,result['state']['feed_revision'])
  self.assertEqual(result['state']['intent'],self.state['intent']);self.assertTrue(page['items'])
  self.assertNotIn('Ecco altre',result['assistant_message']);self.assertIn('dopo il caricamento',result['assistant_message'])
  self.assertFalse({c['id'] for c in first['items']}&{c['id'] for c in page['items']})
  self.assertEqual(result['state']['conversation'][-2]['content'],'Altre proposte con gli stessi criteri')
 async def test_preference_proposal_requires_consent_is_reread_and_repeated_save_has_no_new_effect(self):
  proposed=self.prefs.model_copy(update={'avoid_genres':['Horror']})
  result,_=await self.ask('In generale non mi piacciono gli horror',ChatOperation(operation='propose_preference',assistant_message='Vuoi conservarlo nei gusti abituali?',preference_proposal=proposed))
  self.assertEqual(await store.preferences(self.db,self.user.id),self.prefs)
  saved=await save_preferences(proposed,self.user,self.db,result['state']['version'])
  again=await save_preferences(proposed,self.user,self.db,result['state']['version'])
  self.assertEqual(saved,again);self.assertEqual(await store.preferences(self.db,self.user.id),proposed)
  self.assertTrue(saved['state']['conversation'][1]['preference_proposal']);self.assertEqual(saved['state']['conversation'][1]['proposal_status'],'accepted')
 async def test_explicit_permanent_block_cannot_be_overridden_by_the_model_without_consent(self):
  self.prefs.blocked_genres=['Horror'];await save_preferences(self.prefs,self.user,self.db,None)
  op=ChatOperation(operation='update_intent',assistant_message='Provo horror.',intent=DiscoveryIntent(genres=['Horror'],override_blocked_genres=['Horror']))
  result,_=await self.ask('Oggi vorrei provare horror',op)
  self.assertEqual(result['state']['intent']['genres'],['Documentario']);self.assertFalse(result['feed_updated'])
  self.assertIn('eccezione',result['assistant_message'] if False else result['state']['conversation'][-1]['content'])
  result,_=await self.ask('Sì, solo per questa ricerca',op)
  page=await store.page(self.db,self.user.id,result['state']['feed_revision'])
  self.assertEqual([c['id'] for c in page['items']],[str(self.horror)])
  self.assertEqual((await store.preferences(self.db,self.user.id)).blocked_genres,['Horror'])
 async def test_model_clarification_can_request_but_not_grant_temporary_exception(self):
  self.prefs.blocked_genres=['Horror'];await save_preferences(self.prefs,self.user,self.db,None)
  result,_=await self.ask('Oggi horror',ChatOperation(operation='clarify',assistant_message='Vuoi una deroga temporanea?',exception_genres=['Horror','Thriller']))
  self.assertEqual(result['state']['conversation'][-1]['constraint_conflict'],['Horror'])
  self.assertEqual(result['state']['intent']['override_blocked_genres'],[])
  result,_=await self.ask('Sì, solo questa ricerca',ChatOperation(operation='update_intent',assistant_message='Cerco horror.',intent=DiscoveryIntent(genres=['Horror'])))
  self.assertEqual(result['state']['intent']['override_blocked_genres'],['Horror'])
  result,_=await self.ask('Cambio direzione: documentari',ChatOperation(operation='update_intent',assistant_message='Cerco documentari.',intent=DiscoveryIntent(genres=['Documentario'])))
  self.assertEqual(result['state']['intent']['override_blocked_genres'],[])
  result,_=await self.ask('Adesso horror di nuovo',ChatOperation(operation='update_intent',assistant_message='Cerco horror.',intent=DiscoveryIntent(genres=['Horror'])))
  self.assertFalse(result['feed_updated']);self.assertIn('constraint_conflict',result['state']['conversation'][-1])
 async def test_unchanged_filter_save_preserves_revision_and_existing_session_scope(self):
  from app.api.routes.discovery import intent
  before=await store.state(self.db,self.user.id)
  result=await intent(IntentUpdate(version=before['version'],intent=DiscoveryIntent.model_validate(before['intent'])),self.user,self.db)
  self.assertEqual(result['version'],before['version']);self.assertEqual(result['feed_revision'],before['feed_revision'])
  self.assertEqual((await store.state(self.db,self.user.id))['candidate_ids'],before['candidate_ids'])
 async def test_noop_intent_does_not_reorder_feed(self):
  before=await store.state(self.db,self.user.id)
  result,_=await self.ask('Mantieni questi criteri',ChatOperation(operation='update_intent',assistant_message='Restano gli stessi criteri.',intent=DiscoveryIntent.model_validate(before['intent'])))
  self.assertFalse(result['feed_updated']);self.assertEqual(result['state']['feed_revision'],before['feed_revision'])
 async def test_reset_keeps_conversation_beyond_twenty_messages_and_permanent_preferences(self):
  previous=await store.state(self.db,self.user.id);history=[{'role':'user','content':f'TEST ONLY {i}'} for i in range(24)]
  previous=await store.update(self.db,self.user.id,previous,previous['intent'],history,recompute=False);await self.db.commit()
  result=await reset(SearchReset(version=previous['version'],intent=DiscoveryIntent()),self.user,self.db)
  self.assertEqual(result['conversation'][:24],history);self.assertEqual(await store.preferences(self.db,self.user.id),self.prefs)
 async def test_tonight_exploration_clears_search_constraints_but_keeps_permanent_exclusions(self):
  from app.discovery.feed_page import page
  self.prefs=DurablePreferences(favorite_genres=['Documentario'],blocked_genres=['Horror'],min_year=2009)
  updated=await save_preferences(self.prefs,self.user,self.db,None)
  old=updated['state']
  prior=await store.state(self.db,self.user.id)
  active=await reset(SearchReset(version=old['version'],start_with_criteria=True,
    intent=DiscoveryIntent(personalization='explore',catalog_filter_overrides=['min_year','max_year','min_public_rating'])),self.user,self.db)
  persisted=await store.state(self.db,self.user.id)
  self.assertEqual(active['intent']['personalization'],'current_search')
  self.assertEqual(active['intent']['genres'],[])
  self.assertIsNone(active['intent']['min_year'])
  self.assertNotEqual(persisted['seed'],prior['seed'])
  self.assertEqual(active['feed_revision'],old['feed_revision']+1)
  self.assertEqual(active['conversation'][:-1],old['conversation'])
  all_ids=set()
  offset=0
  while offset is not None:
   result=await page(self.db,self.user.id,active['feed_revision'],offset)
   all_ids.update(card['id'] for card in result['items'])
   offset=result['next_offset']
  self.assertIn(str(self.docs[0]),all_ids)
  self.assertNotIn(str(self.horror),all_ids)
  self.assertEqual(await store.preferences(self.db,self.user.id),self.prefs)
  reply,model=await self.ask('Mi suggerisci qualcosa di particolare?',ChatOperation(operation='inform',assistant_message='Ti propongo di esplorare il catalogo.'))
  self.assertFalse(reply['feed_updated'])
  self.assertEqual(model.call_args.args[1],active['conversation'][-1:])

 async def test_external_reference_is_not_imported_and_ambiguous_titles_do_not_fetch_arbitrary_details(self):
  before=await self.db.scalar(text('SELECT count(*) FROM content'))
  replies=[{'results':[{'id':123,'media_type':'movie','title':'TEST ONLY Outside','adult':False}]},{'title':'TEST ONLY Outside','runtime':170,'genres':[{'name':'Thriller'}],'overview':'Verified mock provider metadata'}]
  with patch('app.discovery.search.ExternalApiClient') as factory:
   factory.return_value.tmdb_get=AsyncMock(side_effect=replies)
   result=await execute_lookup(self.db,CatalogLookup(action='titles',query='TEST ONLY Outside'))
   self.assertEqual(factory.return_value.tmdb_get.await_count,2)
  self.assertFalse(result['references'][0]['proposable']);self.assertEqual(result['references'][0]['runtime_minutes'],170)
  self.assertEqual(await self.db.scalar(text('SELECT count(*) FROM content')),before)
  with patch('app.discovery.search.ExternalApiClient') as factory:
   factory.return_value.tmdb_get=AsyncMock(return_value={'results':[{'id':1,'media_type':'movie','title':'Same'},{'id':2,'media_type':'tv','name':'Same'}]})
   result=await execute_lookup(self.db,CatalogLookup(action='titles',query='Same'))
   self.assertTrue(result['ambiguous_reference']);self.assertEqual(factory.return_value.tmdb_get.await_count,1)
 async def test_errors_leave_history_preferences_and_revision_unchanged(self):
  previous=await store.state(self.db,self.user.id)
  for status,code in [(502,'ai_invalid_response'),(503,'ai_unavailable'),(504,'ai_timeout')]:
   with patch('app.api.routes.discovery.converse',AsyncMock(side_effect=HTTPException(status,detail={'code':code}))):
    with self.assertRaises(HTTPException):await chat(ChatRequest(version=previous['version'],message='TEST ONLY'),self.user,self.db)
   await self.db.rollback();await self.db.refresh(self.user)
   self.assertEqual(store.public_state(await store.state(self.db,self.user.id)),store.public_state(previous))
   self.assertEqual(await store.preferences(self.db,self.user.id),self.prefs)
 async def test_stale_chat_is_rejected_before_a_paid_call(self):
  with patch('app.api.routes.discovery.converse',AsyncMock()) as model:
   with self.assertRaises(HTTPException) as error:await chat(ChatRequest(version=self.state['version']-1,message='TEST ONLY'),self.user,self.db)
   self.assertEqual(error.exception.status_code,409);model.assert_not_awaited()
 async def test_reference_lookup_is_bounded_then_a_shorter_global_feed_is_built(self):
  first=ChatOperation(operation='lookup',assistant_message='Cerco il riferimento.',lookup=CatalogLookup(action='titles',query='TEST ONLY Outside'))
  final=ChatOperation(operation='update_intent',assistant_message='Proposte più brevi del riferimento da 170 minuti.',intent=DiscoveryIntent(genres=['Thriller'],max_minutes=169))
  responses=[(first,{'provider':'TEST','model':'TEST','input_tokens':1,'output_tokens':1}),(final,{'provider':'TEST','model':'TEST','input_tokens':1,'output_tokens':1})]
  with patch('app.api.routes.discovery.converse',AsyncMock(side_effect=responses)) as model,patch('app.discovery.search.ExternalApiClient') as provider:
   provider.return_value.tmdb_get=AsyncMock(side_effect=[{'results':[{'id':123,'media_type':'movie','title':'TEST ONLY Outside'}]},{'title':'TEST ONLY Outside','runtime':170,'genres':[{'name':'Thriller'}]}])
   result=await chat(ChatRequest(version=self.state['version'],message='Come TEST ONLY Outside ma più breve'),self.user,self.db)
   self.assertEqual(model.await_count,2);self.assertFalse(model.call_args.args[-1]);self.assertEqual(provider.return_value.tmdb_get.await_count,2)
   self.assertEqual(model.call_args.args[-2]['references'][0]['runtime_minutes'],170)
  page=await store.page(self.db,self.user.id,result['state']['feed_revision'])
  self.assertEqual([c['id'] for c in page['items']],[str(self.thriller)])
 async def test_late_model_response_cannot_overwrite_newer_filters(self):
  async def concurrent_change(*args,**kwargs):
   async with self.sessions() as other:
    previous=await store.state(other,self.user.id)
    await store.update(other,self.user.id,previous,DiscoveryIntent(genres=['Horror']).model_dump(mode='json'),previous['conversation']);await other.commit()
   return ChatOperation(operation='inform',assistant_message='Risposta ormai obsoleta.'),{}
  with patch('app.api.routes.discovery.converse',AsyncMock(side_effect=concurrent_change)):
   with self.assertRaises(HTTPException) as error:await chat(ChatRequest(version=self.state['version'],message='TEST ONLY concorrente'),self.user,self.db)
   self.assertEqual(error.exception.status_code,409)
  await self.db.refresh(self.user)
  current=await store.state(self.db,self.user.id)
  self.assertEqual(current['intent']['genres'],['Horror']);self.assertEqual(current['conversation'],[])
 async def test_confirming_an_already_current_preference_closes_the_proposal_once(self):
  result,_=await self.ask('Conserva i gusti attuali',ChatOperation(operation='propose_preference',assistant_message='Vuoi confermare?',preference_proposal=self.prefs))
  saved=await save_preferences(self.prefs,self.user,self.db,result['state']['version'])
  repeated=await save_preferences(self.prefs,self.user,self.db,result['state']['version'])
  self.assertEqual(saved,repeated);self.assertEqual(saved['state']['feed_revision'],result['state']['feed_revision'])
  self.assertEqual(saved['state']['conversation'][-1]['proposal_status'],'accepted')

 async def test_second_chat_is_rejected_before_model_while_the_first_holds_its_lock(self):
  import asyncio
  entered=asyncio.Event();release=asyncio.Event()
  async def delayed(*args,**kwargs):
   entered.set();await release.wait();return ChatOperation(operation='inform',assistant_message='TEST ONLY'),{}
  with patch('app.api.routes.discovery.converse',AsyncMock(side_effect=delayed)) as model:
   task=asyncio.create_task(chat(ChatRequest(version=self.state['version'],message='TEST ONLY FIRST'),self.user,self.db))
   await asyncio.wait_for(entered.wait(),5)
   async with self.sessions() as other:
    with self.assertRaises(HTTPException) as error:await chat(ChatRequest(version=self.state['version'],message='TEST ONLY SECOND'),self.user,other)
    self.assertEqual(error.exception.detail['code'],'chat_busy');self.assertEqual(model.await_count,1)
   release.set();await task
 async def test_late_model_cannot_overwrite_a_confirmed_preference_edit(self):
  proposed=DurablePreferences(favorite_genres=['Thriller'],blocked_genres=['Horror'])
  async def concurrent_preference(*args,**kwargs):
   async with self.sessions() as other:await save_preferences(proposed,self.user,other,None)
   return ChatOperation(operation='update_intent',assistant_message='TEST ONLY OLD',intent=DiscoveryIntent(genres=['Documentario'])),{}
  with patch('app.api.routes.discovery.converse',AsyncMock(side_effect=concurrent_preference)):
   with self.assertRaises(HTTPException) as error:await chat(ChatRequest(version=self.state['version'],message='TEST ONLY'),self.user,self.db)
   self.assertEqual(error.exception.status_code,409)
  await self.db.refresh(self.user)
  self.assertEqual(await store.preferences(self.db,self.user.id),proposed)

 async def test_unrelated_editor_save_does_not_mark_an_abandoned_ai_proposal_as_accepted(self):
  pending=DurablePreferences(favorite_genres=['Horror'])
  await self.ask('TEST ONLY proposal',ChatOperation(operation='propose_preference',assistant_message='Confermi?',preference_proposal=pending))
  chosen=DurablePreferences(favorite_genres=['Thriller'])
  saved=await save_preferences(chosen,self.user,self.db,None)
  proposal=next(m for m in saved['state']['conversation'] if m.get('preference_proposal'))
  self.assertEqual(proposal['proposal_status'],'superseded')
  self.assertEqual(await store.preferences(self.db,self.user.id),chosen)

 async def test_manual_filters_cannot_invent_or_carry_a_temporary_exception_to_new_genres(self):
  from app.api.routes.discovery import intent
  self.prefs.blocked_genres=['Horror'];await save_preferences(self.prefs,self.user,self.db,None)
  operation=ChatOperation(operation='update_intent',assistant_message='TEST ONLY',intent=DiscoveryIntent(genres=['Horror']))
  await self.ask('Horror',operation);result,_=await self.ask('Sì, solo questa ricerca',operation)
  changed=await intent(IntentUpdate(version=result['state']['version'],intent=DiscoveryIntent(genres=['Documentario'],override_blocked_genres=['Horror'])),self.user,self.db)
  self.assertEqual(changed['intent']['override_blocked_genres'],[])
  with self.assertRaises(HTTPException) as error:await intent(IntentUpdate(version=changed['version'],intent=DiscoveryIntent(genres=['Horror'],override_blocked_genres=['Horror'])),self.user,self.db)
  self.assertEqual(error.exception.detail['code'],'permanent_exclusion_conflict')
 async def test_editing_mandatory_blocks_revokes_prior_temporary_permission(self):
  self.prefs.blocked_genres=['Horror'];await save_preferences(self.prefs,self.user,self.db,None)
  operation=ChatOperation(operation='update_intent',assistant_message='TEST ONLY',intent=DiscoveryIntent(genres=['Horror']))
  await self.ask('Horror',operation);result,_=await self.ask('Sì, solo questa ricerca',operation)
  self.assertEqual(result['state']['intent']['override_blocked_genres'],['Horror'])
  saved=await save_preferences(DurablePreferences(),self.user,self.db,None)
  self.assertEqual(saved['state']['intent']['override_blocked_genres'],[])

 async def test_model_vocabulary_errors_are_ai_errors_and_leave_preferences_and_history_unchanged(self):
  cases=[
   (ChatOperation(operation='update_intent',assistant_message='TEST ONLY',intent=DiscoveryIntent(genres=['TEST_UNKNOWN_GENRE'])),'unknown_genre'),
   (ChatOperation(operation='update_intent',assistant_message='TEST ONLY',intent=DiscoveryIntent(platform_ids=[uuid4()],platform_required=True)),'unknown_platform'),
   (ChatOperation(operation='propose_preference',assistant_message='TEST ONLY',preference_proposal=DurablePreferences(favorite_genres=['Drama'],avoid_genres=['Dramma'])),'conflicting_genres')]
  for operation,reason in cases:
   before=store.public_state(await store.state(self.db,self.user.id))
   with self.assertRaises(HTTPException) as error:await self.ask('TEST ONLY',operation)
   self.assertEqual(error.exception.status_code,502);self.assertEqual(error.exception.detail,{'code':'ai_invalid_response','reason':reason})
   await self.db.rollback();await self.db.refresh(self.user)
   self.assertEqual(store.public_state(await store.state(self.db,self.user.id)),before)
   self.assertEqual(await store.preferences(self.db,self.user.id),self.prefs)

 async def test_explicit_animation_only_replaces_old_filters_without_model_or_permanent_edits(self):
  animation=uuid4();self.db.add(Genre(id=animation,name='Animation'));await self.db.flush();self.db.add(ContentGenre(content_id=self.docs[0],genre_id=animation));await self.db.commit()
  # Public vocabulary cache is deliberately refreshed for this isolated fixture change.
  from app.discovery.catalog import _vocabulary
  _vocabulary.pop(self.db.bind,None);self.db.info.pop('gaas_vocabulary',None)
  old=DiscoveryIntent(genres=['Thriller'],moods=['teso'],languages=['ko'],min_year=2000,max_minutes=150)
  before=await store.update(self.db,self.user.id,await store.state(self.db,self.user.id),old.model_dump(mode='json'),[]);await self.db.commit()
  with patch('app.api.routes.discovery.converse',AsyncMock(side_effect=AssertionError('Exact replacement must not need a paid model'))):
   result=await chat(ChatRequest(version=before['version'],message='solo animazione sotto 90 minuti, unico filtro'),self.user,self.db)
  new=result['state']['intent']
  self.assertEqual(new['genres'],['Animation']);self.assertEqual(new['max_minutes'],90)
  self.assertEqual(new['moods'],[]);self.assertEqual(new['languages'],[]);self.assertIsNone(new['min_year'])
  self.assertEqual(result['usage']['provider'],'rules');self.assertEqual(await store.preferences(self.db,self.user.id),self.prefs)
 async def test_explicit_replacement_keeps_permanent_exclusions_and_asks_for_exception(self):
  from app.api.routes.discovery import explicit_filter_replacement
  result=explicit_filter_replacement('solo animazione sotto 90 minuti, unico filtro',{'category':'movie'},{'genres':['Animation']})
  from app.discovery.store import effective_intent
  effective=effective_intent(result,DurablePreferences(blocked_genres=['Animation']))
  self.assertIn('Animation',effective.exclude_genres);self.assertEqual(result.override_blocked_genres,[])

 async def test_declined_proposal_is_closed_without_preference_or_candidate_changes(self):
  proposed=self.prefs.model_copy(update={'favorite_genres':['Documentario','Thriller']})
  offered,_=await self.ask('TEST ONLY offer',ChatOperation(operation='propose_preference',assistant_message='Confermi?',preference_proposal=proposed))
  before=await store.state(self.db,self.user.id)
  result,model=await self.ask('Rifiuto questa proposta.',ChatOperation(operation='inform',assistant_message='TEST ONLY unused'))
  model.assert_not_awaited()
  self.assertEqual(result['operation'],'decline_preference')
  self.assertEqual(result['state']['feed_revision'],before['feed_revision'])
  self.assertEqual(result['state']['intent'],before['intent'])
  self.assertEqual((await store.state(self.db,self.user.id))['candidate_ids'],before['candidate_ids'])
  self.assertEqual(await store.preferences(self.db,self.user.id),self.prefs)
  self.assertEqual(next(m for m in result['state']['conversation'] if m.get('preference_proposal'))['proposal_status'],'declined')
  with self.assertRaises(HTTPException) as error:await save_preferences(proposed,self.user,self.db,result['state']['version'])
  self.assertEqual(error.exception.detail['code'],'stale_preference_proposal')
 async def test_model_can_close_a_natural_language_refusal_without_mutating_preferences(self):
  await self.ask('TEST ONLY offer',ChatOperation(operation='propose_preference',assistant_message='Confermi?',preference_proposal=self.prefs))
  result,_=await self.ask('No grazie, non salvarlo',ChatOperation(operation='decline_preference',assistant_message='Proposta annullata.'))
  self.assertFalse(result['feed_updated']);self.assertEqual(await store.preferences(self.db,self.user.id),self.prefs)
  self.assertEqual(next(m for m in result['state']['conversation'] if m.get('preference_proposal'))['proposal_status'],'declined')
