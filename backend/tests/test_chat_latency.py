"""Chat snapshots and failure fences, guarded disposable PostgreSQL only."""
import json
from pathlib import Path
from unittest.mock import patch,AsyncMock
from uuid import UUID,uuid4
from sqlalchemy import text
from fastapi import HTTPException
from test_chat_operations import ChatOperationsTests
from app.api.routes.discovery import chat
from app.discovery import store,guided,chat_operations as ops
from app.discovery.contracts import ChatRequest,ChatOperation,DiscoveryIntent

class ChatLatencyTests(ChatOperationsTests):
 async def asyncSetUp(self):
  await super().asyncSetUp()
  async with self.engine.connect() as conn:
   raw=await conn.get_raw_connection()
   await raw.driver_connection.execute((Path(__file__).resolve().parents[1]/'supabase/migrations/20261117153906_guided_discovery.sql').read_text())
  store._capabilities.pop(self.engine,None)
  self.previous_session=await guided.start(self.db,self.owner,self.state['feed_revision'])

 async def test_complete_snapshot_matches_authenticated_rereads_and_receipt(self):
  payload=ChatRequest(request_id=uuid4(),version=self.state['version'],message='Massimo 100 minuti. Mantieni gli altri criteri e non modificare i miei gusti permanenti.',focus='auto')
  with patch('app.api.routes.discovery.converse',AsyncMock()) as model:
   result=await chat(payload,self.actor,self.db,include_feed=True);model.assert_not_awaited()
  self.assertEqual(result['state']['intent']['genres'],['Documentario'])
  self.assertEqual(result['state']['intent']['max_minutes'],100)
  self.assertEqual(result['page']['revision'],result['state']['feed_revision'])
  self.assertEqual(result['guided_session']['feed_revision'],result['page']['revision'])
  async with self.sessions() as other:
   state=await store.state(other,self.owner)
   self.assertEqual(store.public_state(state),result['state'])
   session=await guided.current_public(other,self.owner,state['feed_revision'])
   self.assertEqual(session['id'],result['guided_session']['id'])
   self.assertEqual(session['status'],result['guided_session']['status'])
   self.assertEqual(await other.scalar(text('SELECT count(*) FROM decision_receipts')),0)
   self.assertEqual(await store.preferences(other,self.owner),self.prefs)
  receipt=await ops.read(self.db,self.owner,payload.request_id)
  self.assertEqual(receipt['status'],'COMPLETED')
  self.assertEqual(receipt['response']['page'],result['page'])
  replay=await chat(payload,self.actor,self.db,include_feed=True)
  self.assertTrue(replay['operation_replayed'])
  self.assertEqual(await self.db.scalar(text('SELECT count(*) FROM discovery_sessions WHERE user_id=:u'),{'u':self.owner}),2)

 async def test_information_does_not_deliver_or_create_feed(self):
  with patch('app.api.routes.discovery.converse',AsyncMock(return_value=self.answer())):
   result=await chat(self.payload(),self.actor,self.db,include_feed=True)
  self.assertFalse(result['feed_updated']);self.assertNotIn('page',result);self.assertNotIn('guided_session',result)

 async def test_conflicting_year_is_clarified_and_open_period_updates_feed_with_receipt(self):
  previous=await store.update(self.db,self.owner,self.state,{**self.state['intent'],'min_year':1980,'max_year':1999},[])
  await self.db.commit()
  first=ChatRequest(request_id=uuid4(),version=previous['version'],message='Film dal 2005')
  with patch('app.api.routes.discovery.converse',AsyncMock(side_effect=AssertionError('The year requests should use local rules'))):
   clarification=await chat(first,self.actor,self.db,include_feed=True)
   self.assertEqual(clarification['operation'],'clarify')
   self.assertEqual(clarification['state']['intent'],previous['intent'])
   self.assertEqual(clarification['state']['feed_revision'],previous['feed_revision'])
   second=ChatRequest(request_id=uuid4(),version=clarification['state']['version'],message='dal 2005 in poi')
   applied=await chat(second,self.actor,self.db,include_feed=True)
  self.assertTrue(applied['feed_updated'])
  self.assertEqual((applied['state']['intent']['min_year'],applied['state']['intent']['max_year']),(2005,None))
  self.assertEqual(applied['state']['intent']['genres'],previous['intent']['genres'])
  self.assertEqual(applied['page']['revision'],applied['state']['feed_revision'])
  self.assertEqual((await ops.read(self.db,self.owner,first.request_id))['status'],'COMPLETED')
  self.assertEqual((await ops.read(self.db,self.owner,second.request_id))['response']['state'],applied['state'])

 async def test_bundle_failure_rolls_back_intent_session_delivery_and_completes_failed_receipt(self):
  payload=ChatRequest(request_id=uuid4(),version=self.state['version'],message='Massimo 100 minuti',focus='auto')
  with patch('app.discovery.feed_page.page',AsyncMock(side_effect=RuntimeError('TEST ONLY serialization failure'))):
   with self.assertRaises(RuntimeError):await chat(payload,self.actor,self.db,include_feed=True)
  current=await store.state(self.db,self.owner)
  for field in ['version','feed_revision','intent','seen_ids']:self.assertEqual(current[field],self.state[field])
  self.assertEqual(await self.db.scalar(text('SELECT count(*) FROM discovery_sessions WHERE user_id=:u'),{'u':self.owner}),1)
  self.assertEqual((await ops.read(self.db,self.owner,payload.request_id))['status'],'FAILED')

 async def test_final_commit_failure_does_not_return_or_persist_snapshot(self):
  real_commit=self.db.commit;calls=0
  async def commit():
   nonlocal calls
   calls+=1
   if calls==2:raise RuntimeError('TEST ONLY failed commit')
   await real_commit()
  payload=ChatRequest(request_id=uuid4(),version=self.state['version'],message='Massimo 100 minuti',focus='auto')
  with patch.object(self.db,'commit',side_effect=commit):
   with self.assertRaises(RuntimeError):await chat(payload,self.actor,self.db,include_feed=True)
  self.assertEqual((await store.state(self.db,self.owner))['version'],self.state['version'])
  self.assertEqual((await ops.read(self.db,self.owner,payload.request_id))['status'],'FAILED')

 async def test_locked_state_cannot_be_reused_for_another_owner_or_revision(self):
  for owner,revision in [(uuid4(),self.state['feed_revision']),(self.owner,self.state['feed_revision']+1)]:
   with self.assertRaises(HTTPException):await guided.start(self.db,owner,revision,locked_state=self.state,commit=False)
