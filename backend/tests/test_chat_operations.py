"""Local disposable Postgres only. Every model response is simulated."""
import asyncio,os,unittest
from pathlib import Path
from uuid import uuid4
from types import SimpleNamespace
from unittest.mock import patch,AsyncMock
from sqlalchemy import text
from sqlalchemy.ext.asyncio import create_async_engine,async_sessionmaker
from fastapi import HTTPException
import test_global_discovery as global_tests
from discovery_database import TEST_URL
from app.discovery import store,chat_operations as ops
from app.discovery.contracts import ChatRequest,ChatOperation,DiscoveryIntent,DurablePreferences
from app.api.routes.discovery import chat,save_preferences
from app.config.settings import get_settings

@unittest.skipUnless(os.getenv('GAAS_TEST_POSTGRES')=='1','Requires isolated PostgreSQL')
class ChatOperationsTests(unittest.IsolatedAsyncioTestCase):
 async def asyncSetUp(self):
  await global_tests.GlobalDiscoveryTests.asyncSetUp(self)
  self.owner=self.user.id;self.actor=SimpleNamespace(id=self.owner)
  await self.db.commit()
  async with self.engine.connect() as connection:
   raw=await connection.get_raw_connection()
   await raw.driver_connection.execute("DO $$ BEGIN CREATE ROLE anon; EXCEPTION WHEN duplicate_object THEN NULL; END $$")
   await raw.driver_connection.execute((Path(__file__).resolve().parents[1]/'supabase/migrations/20261123120000_chat_operations.sql').read_text(encoding='utf-8'))
  await self.db.close();await self.engine.dispose()
  self.engine=create_async_engine(TEST_URL,pool_size=1,max_overflow=0,pool_timeout=2)
  self.sessions=async_sessionmaker(self.engine,expire_on_commit=False);self.db=self.sessions()
  self.flag=patch('app.api.routes.discovery.get_settings',return_value=get_settings().model_copy(update={'discovery_chat_operations_enabled':True}));self.flag.start()
 async def asyncTearDown(self):
  self.flag.stop();await self.db.close();await self.engine.dispose()
 def payload(self):return ChatRequest(request_id=uuid4(),version=self.state['version'],message='TEST ONLY information')
 def answer(self):return ChatOperation(operation='inform',assistant_message='TEST ONLY answer'),{}

 async def test_ambiguous_focus_waits_without_feed_change_then_similar_search_is_global(self):
  from app.models.entities import Content,ContentGenre
  from datetime import date
  first=ChatRequest(request_id=uuid4(),version=self.state['version'],message='Qualcosa di più leggero.',selected_content_id=self.docs[0],focus='auto')
  with patch('app.api.routes.discovery.converse',AsyncMock()) as model:
   question=await chat(first,self.actor,self.db);model.assert_not_awaited()
  self.assertFalse(question['feed_updated']);self.assertEqual(question['state']['intent'],self.state['intent']);self.assertEqual(question['state']['feed_revision'],self.state['feed_revision'])
  self.assertEqual(question['focus_question']['reference_id'],str(self.docs[0]))
  extra=uuid4();self.db.add(Content(id=extra,type='movie',source='fixture',external_id='FOCUS_EXTRA',title='TEST EXTRA',release_date=date(2000,1,1),is_adult=False,cover_url='https://example.com/extra.jpg'))
  genre=await self.db.scalar(text("SELECT id FROM genres WHERE name='Documentario'"));self.db.add(ContentGenre(content_id=extra,genre_id=genre));await self.db.commit()
  choose=ChatRequest(request_id=uuid4(),version=question['state']['version'],message='Simile a questo',selected_content_id=self.docs[0],focus='title',resolve_focus_request_id=first.request_id)
  with patch('app.api.routes.discovery.converse',AsyncMock()) as model:
   result=await chat(choose,self.actor,self.db);model.assert_not_awaited()
  self.assertTrue(result['feed_updated']);self.assertEqual(result['state']['intent']['genres'],['Documentario'])
  current=await store.state(self.db,self.owner);self.assertIn(extra,current['candidate_ids'])
  self.assertEqual(await store.preferences(self.db,self.owner),self.prefs)

 async def test_independent_focus_uses_original_request_without_old_title_filters(self):
  first=ChatRequest(request_id=uuid4(),version=self.state['version'],message='Qualcosa di più leggero.',selected_content_id=self.docs[0],focus='auto')
  question=await chat(first,self.actor,self.db)
  choice=ChatRequest(request_id=uuid4(),version=question['state']['version'],message='Nuova ricerca',focus='independent',resolve_focus_request_id=first.request_id)
  with patch('app.api.routes.discovery.converse',AsyncMock()) as model:
   result=await chat(choice,self.actor,self.db);model.assert_not_awaited()
  self.assertEqual(result['state']['intent']['genres'],[]);self.assertEqual(result['state']['intent']['moods'],['leggero'])
  self.assertIn(self.thriller,(await store.state(self.db,self.owner))['candidate_ids']);self.assertEqual(await store.preferences(self.db,self.owner),self.prefs)

 async def test_a_different_message_supersedes_the_focus_question_and_ids_are_stable(self):
  first=ChatRequest(request_id=uuid4(),version=self.state['version'],message='Qualcosa di più leggero.',selected_content_id=self.docs[0],focus='auto');question=await chat(first,self.actor,self.db)
  info=ChatRequest(request_id=uuid4(),version=question['state']['version'],message='Di cosa parla questo film?',selected_content_id=self.docs[0],focus='title')
  with patch('app.api.routes.discovery.converse',AsyncMock(return_value=self.answer())):
   result=await chat(info,self.actor,self.db)
  self.assertFalse(result['feed_updated']);self.assertEqual(result['state']['conversation'][-2]['id'],str(info.request_id)+':user')
  replay=await chat(info,self.actor,self.db);self.assertTrue(replay['operation_replayed']);self.assertEqual(result['state']['conversation'],replay['state']['conversation'])
  stale=ChatRequest(request_id=uuid4(),version=result['state']['version'],message='Nuova ricerca',focus='independent',resolve_focus_request_id=first.request_id)
  with self.assertRaises(HTTPException) as error:await chat(stale,self.actor,self.db)
  self.assertEqual(error.exception.detail['code'],'stale_focus_question')

 async def test_explicit_new_search_is_rules_only_and_empty_results_do_not_relax_filters(self):
  payload=ChatRequest(request_id=uuid4(),version=self.state['version'],message='Nuova ricerca: thriller sotto 5 minuti.',focus='independent')
  with patch('app.api.routes.discovery.converse',AsyncMock()) as model:
   result=await chat(payload,self.actor,self.db);model.assert_not_awaited()
  self.assertEqual(result['state']['intent']['genres'],['Thriller']);self.assertEqual(result['state']['intent']['max_minutes'],5)
  self.assertEqual((await store.state(self.db,self.owner))['candidate_ids'],[]);self.assertEqual(await store.preferences(self.db,self.owner),self.prefs)

 async def test_cancellation_before_claim_fences_a_delayed_post(self):
  payload=self.payload();cancelled=await ops.cancel(self.db,self.owner,payload.request_id,payload)
  self.assertEqual(cancelled['status'],'ABANDONED')
  with patch('app.api.routes.discovery.converse',AsyncMock()) as model:
   with self.assertRaises(HTTPException):await chat(payload,self.actor,self.db)
   model.assert_not_awaited()
  self.assertEqual((await store.state(self.db,self.owner))['version'],self.state['version'])

 async def test_focus_cancellation_during_model_prevents_late_application(self):
  payload=self.payload();entered=asyncio.Event();release=asyncio.Event()
  async def model(*args,**kwargs):entered.set();await release.wait();return ChatOperation(operation='update_intent',assistant_message='TEST LATE',intent=DiscoveryIntent(genres=['Thriller'])),{}
  with patch('app.api.routes.discovery.converse',AsyncMock(side_effect=model)):
   task=asyncio.create_task(chat(payload,self.actor,self.db));await asyncio.wait_for(entered.wait(),5)
   async with self.sessions() as other:result=await ops.cancel(other,self.owner,payload.request_id,payload)
   self.assertEqual(result['status'],'ABANDONED');release.set()
   with self.assertRaises(HTTPException):await task
  current=await store.state(self.db,self.owner);self.assertEqual(current['intent'],self.state['intent']);self.assertEqual(current['conversation'],self.state['conversation'])

 async def test_committed_operation_wins_late_cancel_and_other_owner_cannot_cancel_it(self):
  payload=self.payload()
  with patch('app.api.routes.discovery.converse',AsyncMock(return_value=self.answer())):result=await chat(payload,self.actor,self.db)
  completed=await ops.cancel(self.db,self.owner,payload.request_id,payload);self.assertEqual(completed['status'],'COMPLETED');self.assertEqual(completed['response']['request_id'],str(payload.request_id))
  with self.assertRaises(HTTPException) as error:await ops.cancel(self.db,uuid4(),payload.request_id)
  self.assertEqual(error.exception.status_code,404)
  self.assertEqual((await store.state(self.db,self.owner))['conversation'],result['state']['conversation'])

 async def test_old_client_without_recovery_id_is_rejected_before_model(self):
  with patch('app.api.routes.discovery.converse',AsyncMock(return_value=self.answer())) as model:
   with self.assertRaises(HTTPException) as error:await chat(ChatRequest(version=self.state['version'],message='TEST ONLY'),self.actor,self.db)
   self.assertEqual(error.exception.detail['code'],'chat_reload_required');model.assert_not_awaited()

 async def test_http_contention_before_after_with_one_connection_and_suspended_model(self):
  import httpx,json,time
  from app.main import app
  from app.db import get_db
  async def database():
   async with self.sessions() as db:yield db
  app.dependency_overrides[get_db]=database
  samples=[]
  try:
   with patch('app.api.deps.get_auth_user',AsyncMock(return_value={'id':str(self.owner)})):
    async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app,raise_app_exceptions=False),base_url='http://test',headers={'Authorization':'Bearer TEST_ONLY'}) as client:
     for enabled in [False,True]:
      current=await store.state(self.db,self.owner);await self.db.commit()
      payload=self.payload().model_copy(update={'version':current['version']})
      entered=asyncio.Event();release=asyncio.Event()
      async def model(*args):entered.set();await release.wait();return self.answer()
      with patch('app.api.routes.discovery.get_settings',return_value=get_settings().model_copy(update={'discovery_chat_operations_enabled':enabled})),patch('app.api.routes.discovery.converse',AsyncMock(side_effect=model)):
       task=asyncio.create_task(client.post('/discovery/chat',json=payload.model_dump(mode='json')))
       await asyncio.wait_for(entered.wait(),5)
       started=time.perf_counter();response=await client.get('/profile')
       samples.append({'lease':enabled,'route':'/profile','http_status':response.status_code,'duration_ms':round((time.perf_counter()-started)*1000,1)})
       self.assertEqual(response.status_code,200 if enabled else 500)
       if enabled:
        started=time.perf_counter();response=await client.get('/discovery/feed',params={'revision':current['feed_revision']})
        samples.append({'lease':True,'route':'/discovery/feed','http_status':response.status_code,'duration_ms':round((time.perf_counter()-started)*1000,1)})
        self.assertEqual(response.status_code,200)
       release.set();self.assertEqual((await task).status_code,200)
   print('CHAT_CONTENTION_SIMULATION '+json.dumps(samples))
  finally:app.dependency_overrides.pop(get_db,None)

 async def test_suspended_model_releases_single_connection_for_feed_and_profile_and_blocks_second_chat(self):
  entered=asyncio.Event();release=asyncio.Event();payload=self.payload()
  async def model(*args):entered.set();await release.wait();return self.answer()
  with patch('app.api.routes.discovery.converse',AsyncMock(side_effect=model)) as mocked:
   task=asyncio.create_task(chat(payload,self.actor,self.db));await asyncio.wait_for(entered.wait(),5)
   self.assertFalse(self.db.in_transaction());self.assertEqual(self.engine.pool.checkedout(),0)
   async with self.sessions() as other:
    from app.discovery.feed_page import read_snapshot
    await asyncio.wait_for(read_snapshot(other,self.owner,self.state['feed_revision']),2)
    self.assertEqual(await other.scalar(text('SELECT count(*) FROM profiles WHERE id=:u'),{'u':self.owner}),1)
    await other.rollback()
    with self.assertRaises(HTTPException) as error:await chat(self.payload(),self.actor,other)
    self.assertEqual(error.exception.detail['code'],'chat_busy')
   self.assertEqual(mocked.await_count,1);release.set();await task

 async def test_committed_response_and_same_id_replay_do_not_buy_another_model_call(self):
  payload=self.payload()
  with patch('app.api.routes.discovery.converse',AsyncMock(return_value=self.answer())) as model:
   first=await chat(payload,self.actor,self.db)
   # Discard response: simulate lost acknowledgement, then read/replay.
   receipt=await ops.read(self.db,self.owner,payload.request_id)
   self.assertEqual(receipt['status'],'COMPLETED');self.assertEqual(receipt['response'],first)
   second=await chat(payload,self.actor,self.db)
   self.assertTrue(second.pop('operation_replayed'));self.assertEqual(first,second);self.assertEqual(model.await_count,1)
  self.assertEqual(len((await store.state(self.db,self.owner))['conversation']),2)

 async def test_cancellation_quarantines_operation_without_replay(self):
  entered=asyncio.Event();payload=self.payload()
  async def model(*args):entered.set();await asyncio.Event().wait()
  with patch('app.api.routes.discovery.converse',AsyncMock(side_effect=model)):
   task=asyncio.create_task(chat(payload,self.actor,self.db));await asyncio.wait_for(entered.wait(),5);task.cancel()
   with self.assertRaises(asyncio.CancelledError):await task
  self.assertEqual((await ops.read(self.db,self.owner,payload.request_id))['status'],'UNCERTAIN')

 async def test_timeout_is_uncertain_and_never_automatically_reclaimed(self):
  payload=self.payload()
  with patch('app.api.routes.discovery.converse',AsyncMock(side_effect=HTTPException(504,detail={'code':'ai_timeout'}))) as model:
   with self.assertRaises(HTTPException):await chat(payload,self.actor,self.db)
   self.assertEqual((await ops.read(self.db,self.owner,payload.request_id))['status'],'UNCERTAIN')
   with self.assertRaises(HTTPException) as error:await chat(self.payload(),self.actor,self.db)
   self.assertEqual(error.exception.detail['code'],'chat_busy');self.assertEqual(model.await_count,1)

 async def test_crash_expiry_requires_explicit_release_and_fences_late_commit(self):
  payload=self.payload();operation=await ops.claim(self.db,self.owner,payload,payload.version)
  with self.assertRaises(HTTPException):await ops.release(self.db,self.owner,payload.request_id)
  await self.db.rollback()
  await self.db.execute(text("UPDATE discovery_chat_operations SET deadline=clock_timestamp()-interval '1 second' WHERE user_id=:u"),{'u':self.owner});await self.db.commit()
  self.assertTrue((await ops.read(self.db,self.owner,payload.request_id))['recoverable'])
  with self.assertRaises(HTTPException):await ops.claim(self.db,self.owner,self.payload(),payload.version)
  await self.db.rollback();await ops.release(self.db,self.owner,payload.request_id)
  with self.assertRaises(HTTPException):await ops.before_apply(self.db,operation)
  with self.assertRaises(HTTPException):await ops.claim(self.db,self.owner,payload,payload.version)

 async def test_late_response_cannot_overwrite_changed_intent(self):
  async def changed(*args):
   async with self.sessions() as other:
    previous=await store.state(other,self.owner)
    await store.update(other,self.owner,previous,DiscoveryIntent(genres=['Horror']).model_dump(mode='json'),[]);await other.commit()
   return self.answer()
  with patch('app.api.routes.discovery.converse',AsyncMock(side_effect=changed)):
   with self.assertRaises(HTTPException) as error:await chat(self.payload(),self.actor,self.db)
   self.assertEqual(error.exception.detail['code'],'stale_discovery')
  current=await store.state(self.db,self.owner);self.assertEqual(current['intent']['genres'],['Horror']);self.assertEqual(current['conversation'],[])

 async def test_receipt_and_recovery_are_owned_and_id_cannot_change_payload(self):
  payload=self.payload()
  with patch('app.api.routes.discovery.converse',AsyncMock(return_value=self.answer())):
   await chat(payload,self.actor,self.db)
  with self.assertRaises(HTTPException) as error:await ops.read(self.db,uuid4(),payload.request_id)
  self.assertEqual(error.exception.status_code,404)
  with self.assertRaises(HTTPException) as error:await ops.claim(self.db,self.owner,payload.model_copy(update={'message':'TEST DIFFERENT'}),payload.version)
  self.assertEqual(error.exception.detail['code'],'chat_request_reused')

 async def test_provider_503_closes_operation_without_applying_or_replaying(self):
  payload=self.payload();before=await store.state(self.db,self.owner)
  with patch('app.api.routes.discovery.converse',AsyncMock(side_effect=HTTPException(503,detail={'code':'ai_unavailable'}))) as model:
   with self.assertRaises(HTTPException):await chat(payload,self.actor,self.db)
   receipt=await ops.read(self.db,self.owner,payload.request_id)
   self.assertEqual(receipt['status'],'FAILED');self.assertIsNone(receipt['response'])
   with self.assertRaises(HTTPException):await chat(payload,self.actor,self.db)
   self.assertEqual(model.await_count,1)
  current=await store.state(self.db,self.owner)
  for key in ['version','feed_revision','intent','conversation']:self.assertEqual(current[key],before[key])
  self.assertEqual(await store.preferences(self.db,self.owner),self.prefs)

 async def test_late_operation_cannot_overwrite_newly_confirmed_preferences(self):
  payload=self.payload();proposed=DurablePreferences(favorite_genres=['Thriller'],blocked_genres=['Horror'])
  newer=None
  async def changed(*args):
   nonlocal newer
   async with self.sessions() as other:
    await save_preferences(proposed,self.actor,other,None)
    newer=await store.state(other,self.owner)
   return ChatOperation(operation='update_intent',assistant_message='TEST ONLY STALE',intent=DiscoveryIntent(genres=['Documentario'])),{}
  with patch('app.api.routes.discovery.converse',AsyncMock(side_effect=changed)):
   with self.assertRaises(HTTPException) as error:await chat(payload,self.actor,self.db)
   self.assertEqual(error.exception.detail['code'],'stale_discovery')
  self.assertEqual(await store.preferences(self.db,self.owner),proposed)
  self.assertEqual((await ops.read(self.db,self.owner,payload.request_id))['status'],'FAILED')
  current=await store.state(self.db,self.owner)
  for key in ['version','feed_revision','intent','conversation']:self.assertEqual(current[key],newer[key])
