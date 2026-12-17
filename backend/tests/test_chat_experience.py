"""Chat semantics, simulated provider wire and isolated database only."""
import json,unittest
from types import SimpleNamespace
from unittest.mock import patch,AsyncMock
from app.discovery.contracts import DiscoveryIntent,DurablePreferences,ChatOperation,ChatRequest
from app.discovery.ai import operation_tools,converse
from app.config.settings import get_settings
from app.api.routes.discovery import explicit_filter_replacement,chat,save_preferences

class ChatWireTests(unittest.IsolatedAsyncioTestCase):
 async def test_gemini_can_really_return_decline_preference_tool(self):
  tool=next(t for t in operation_tools() if t['function']['name']=='gaas_decline_preference')
  self.assertEqual(tool['function']['parameters']['required'],['assistant_message'])
  result=SimpleNamespace(choices=[SimpleNamespace(finish_reason='tool_calls',message=SimpleNamespace(refusal=None,tool_calls=[SimpleNamespace(function=SimpleNamespace(name='gaas_decline_preference',arguments=json.dumps({'assistant_message':'Proposta annullata.'})))]))],usage=None)
  client=SimpleNamespace(chat=SimpleNamespace(completions=SimpleNamespace(create=AsyncMock(return_value=result))),close=AsyncMock())
  settings=get_settings().model_copy(update={'llm_provider':'gemini','gemini_api_key':'TEST_KEY_NOT_REAL'})
  with patch('app.discovery.ai.get_settings',return_value=settings),patch('app.discovery.ai.AsyncOpenAI',return_value=client):
   operation,_=await converse('No grazie, non salvarlo',[],DiscoveryIntent().model_dump(mode='json'),DurablePreferences().model_dump(mode='json'),{'genres':[],'platforms':[]},None,[])
  self.assertEqual(operation.operation,'decline_preference');client.close.assert_awaited_once()
 async def test_exact_animation_replacement_is_bounded_and_leaves_durable_preferences_separate(self):
  old=DiscoveryIntent(genres=['Thriller'],moods=['teso'],max_minutes=100,languages=['ko']).model_dump(mode='json')
  new=explicit_filter_replacement('solo animazione, togli gli altri filtri',old,{'genres':['Animation']})
  self.assertEqual(new.genres,['Animation']);self.assertEqual(new.languages,[]);self.assertEqual(new.moods,[]);self.assertIsNone(new.max_minutes)
  for message in ['non solo animazione, togli gli altri filtri','solo animazione, forse togli gli altri filtri','solo animazione ma non quella italiana']:
   self.assertIsNone(explicit_filter_replacement(message,old,{'genres':['Animation']}))

# Reuse the guarded fresh_database fixture without inheriting its test methods.
from test_global_discovery import GlobalDiscoveryTests
from app.discovery import store
from sqlalchemy import text
from uuid import uuid4
import os
@unittest.skipUnless(os.getenv('GAAS_TEST_POSTGRES')=='1','Requires isolated PostgreSQL')
class ChatExperienceTests(unittest.IsolatedAsyncioTestCase):
 asyncSetUp=GlobalDiscoveryTests.asyncSetUp
 asyncTearDown=GlobalDiscoveryTests.asyncTearDown
 async def ask(self,message,operation=None,**extra):
  current=await store.state(self.db,self.user.id)
  model=AsyncMock(return_value=(operation,{'provider':'TEST_ONLY','model':'TEST_ONLY'})) if operation else AsyncMock(side_effect=AssertionError('No model expected'))
  with patch('app.api.routes.discovery.converse',model):
   result=await chat(ChatRequest(version=current['version'],message=message,focus=extra.pop('focus','auto'),**extra),self.user,self.db)
  return result,model
 async def test_comedy_then_duration_keeps_both_and_rereads_same_criteria(self):
  # Test vocabulary uses Documentary; add an alias-backed Comedy fixture.
  from app.models.entities import Genre,ContentGenre
  genre=uuid4();self.db.add(Genre(id=genre,name='Comedy'));await self.db.flush();self.db.add(ContentGenre(content_id=self.docs[0],genre_id=genre));await self.db.commit()
  from app.discovery.catalog import _vocabulary
  _vocabulary.pop(self.db.bind,None);self.db.info.pop('gaas_vocabulary',None)
  operation=ChatOperation(operation='update_intent',assistant_message='Cerco una commedia.',intent=DiscoveryIntent(genres=['Comedy']))
  first,_=await self.ask('cerco una commedia',operation)
  second,model=await self.ask('sotto 90 minuti');model.assert_not_awaited()
  self.assertEqual(second['state']['intent'],{**first['state']['intent'],'max_minutes':90})
  from app.discovery.feed_page import page
  delivered=await page(self.db,self.user.id,second['state']['feed_revision'])
  self.assertTrue(delivered['items'])
  self.assertTrue(all('Comedy' in c['genres'] and c['runtime_minutes']<=90 for c in delivered['items']))
  await self.db.close();self.db=self.sessions()
  restored=store.public_state(await store.state(self.db,self.user.id))
  self.assertEqual(restored,second['state']);self.assertEqual(await store.preferences(self.db,self.user.id),self.prefs)
 async def test_exact_replacement_conflicting_with_durable_block_cannot_silently_remove_it(self):
  from app.models.entities import Genre,ContentGenre
  genre=uuid4();self.db.add(Genre(id=genre,name='Animation'));await self.db.flush();self.db.add(ContentGenre(content_id=self.docs[0],genre_id=genre));await self.db.commit()
  from app.discovery.catalog import _vocabulary
  _vocabulary.pop(self.db.bind,None);self.db.info.pop('gaas_vocabulary',None)
  prefs=DurablePreferences(blocked_genres=['Animation'])
  await self.db.execute(text('UPDATE user_preferences SET discovery_settings=CAST(:prefs AS jsonb) WHERE user_id=:u'),{'u':self.user.id,'prefs':json.dumps(prefs.model_dump(mode='json'))});await self.db.commit()
  self.db.info.pop('gaas_preferences',None)
  before=store.public_state(await store.state(self.db,self.user.id))
  result,model=await self.ask('solo animazione, togli gli altri filtri');model.assert_not_awaited()
  self.assertFalse(result['feed_updated']);self.assertEqual(result['state']['intent'],before['intent'])
  self.assertEqual(result['state']['conversation'][-1]['constraint_conflict'],['Animation'])
  self.assertEqual((await store.preferences(self.db,self.user.id)).blocked_genres,['Animation'])
 async def test_title_question_with_year_range_does_not_become_a_catalog_filter(self):
  before=store.public_state(await store.state(self.db,self.user.id))
  result,model=await self.ask('Questo film è uscito dal 1990 al 2000?',ChatOperation(operation='inform',assistant_message='È uscito nel 1995.'),selected_content_id=self.docs[0],focus='title')
  model.assert_awaited_once();self.assertFalse(result['feed_updated']);self.assertEqual(result['state']['intent'],before['intent'])
 async def test_legacy_conflict_read_and_explicit_temporary_exception_preserve_other_filters(self):
  from app.discovery.feed_page import page
  from app.discovery.signals import profile_summary
  stored={**self.prefs.model_dump(mode='json'),'favorite_genres':['Horror'],'avoid_genres':['Horror'],'blocked_genres':['Horror']}
  await self.db.execute(text('UPDATE user_preferences SET discovery_settings=CAST(:prefs AS jsonb) WHERE user_id=:u'),{'u':self.user.id,'prefs':json.dumps(stored)});await self.db.commit()
  self.db.info.pop('gaas_preferences',None)
  before=await store.state(self.db,self.user.id)
  summary=await profile_summary(self.db,self.user.id)
  self.assertEqual(summary['declared_conflicts'],['Horror'])
  self.assertEqual(summary['effective_preferences']['favorite_genres'],[])
  criteria=DiscoveryIntent(genres=['Documentario'],min_year=1990,max_year=2019,max_minutes=100,catalog_filter_overrides=['min_year','max_year'])
  previous=await store.update(self.db,self.user.id,before,criteria.model_dump(mode='json'),[]);await self.db.commit()
  initial=await page(self.db,self.user.id,previous['feed_revision'])
  self.assertTrue(initial['items'])
  blocked,model=await self.ask('un horror');model.assert_not_awaited()
  self.assertEqual(blocked['operation'],'clarify')
  self.assertEqual(blocked['state']['feed_revision'],previous['feed_revision'])
  confirmed,model=await self.ask('Usa l’eccezione solo per questa ricerca');model.assert_not_awaited()
  self.assertEqual(confirmed['state']['intent'],{**previous['intent'],'genres':['Horror'],'override_blocked_genres':['Horror']})
  horror_page=await page(self.db,self.user.id,confirmed['state']['feed_revision'])
  self.assertEqual([row['id'] for row in horror_page['items']],[str(self.horror)])
  changed,model=await self.ask('Ok, meglio un thriller');model.assert_not_awaited()
  self.assertEqual(changed['state']['intent'],{**previous['intent'],'genres':['Thriller']})
  thriller_page=await page(self.db,self.user.id,changed['state']['feed_revision'])
  self.assertEqual([row['id'] for row in thriller_page['items']],[str(self.thriller)])
  reopened,model=await self.ask('Nuova ricerca: horror');model.assert_not_awaited()
  self.assertFalse(reopened['feed_updated'])
  self.assertEqual(reopened['state']['conversation'][-1]['constraint_conflict'],['Horror'])
  self.assertEqual((await store.preferences(self.db,self.user.id)).model_dump(mode='json'),stored)
 async def test_exception_decline_and_old_confirmation_cannot_reopen_the_previous_request(self):
  prefs=DurablePreferences(blocked_genres=['Horror'])
  await save_preferences(prefs,self.user,self.db)
  blocked,_=await self.ask('Vorrei un horror')
  declined,model=await self.ask('No, grazie');model.assert_not_awaited()
  self.assertFalse(declined['feed_updated'])
  stale,model=await self.ask('Usa l’eccezione solo per questa ricerca');model.assert_not_awaited()
  self.assertEqual(stale['state']['feed_revision'],blocked['state']['feed_revision'])
  self.assertEqual(stale['state']['intent']['override_blocked_genres'],[])
 async def test_wrong_model_genre_stops_before_feed_change(self):
  before=await store.state(self.db,self.user.id)
  for genres in [['Thriller'],['Horror','Documentario']]:
   wrong=ChatOperation(operation='update_intent',assistant_message='Ecco gli horror.',intent=DiscoveryIntent(genres=genres))
   result,model=await self.ask('Vorrei un horror per sabato, puoi aiutarmi?',wrong)
   model.assert_awaited_once()
   self.assertEqual(result['operation'],'clarify')
   self.assertEqual(result['state']['feed_revision'],before['feed_revision'])
   self.assertEqual(result['state']['intent'],before['intent'])
