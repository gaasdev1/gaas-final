"""Temporary refusals: pure contracts plus guarded disposable PostgreSQL only."""
import os,unittest
from uuid import uuid4,UUID
from unittest.mock import patch
from types import SimpleNamespace
from fastapi import HTTPException
from sqlalchemy import text
from app.discovery.contracts import DiscoveryIntent,IntentUpdate
from app.discovery.proposal_rejections import excluded_proposals,preserve_rejections
from app.discovery import store,guided,adaptive
from app.discovery.decisions import save_decision
from app.api.routes.discovery import intent as update_intent,reset
from test_candidate_sessions import CandidateSessionTests


class RejectionProperties(unittest.TestCase):
 def test_canonical_duplicates_excluded_without_losing_evidence_corpus(self):
  a,b,c=map(str,[uuid4(),uuid4(),uuid4()])
  cards=[{'id':a,'title':'Same Title','release_year':2000,'content_type':'movie'},
         {'id':b,'title':'SAME TITLE!','release_year':2000,'content_type':'movie'},
         {'id':c,'title':'Same Title','release_year':2001,'content_type':'movie'}]
  self.assertEqual(excluded_proposals(cards,DiscoveryIntent(rejected_proposal_ids=[a])),{a,b})
  self.assertEqual(len(cards),3)
 def test_invalid_ids_and_limit_rejected(self):
  from pydantic import ValidationError
  for ids in [['not-an-id'],[uuid4() for _ in range(201)]]:
   with self.assertRaises(ValidationError):DiscoveryIntent(rejected_proposal_ids=ids)


@unittest.skipUnless(os.getenv('GAAS_TEST_POSTGRES')=='1','Guarded disposable PostgreSQL only')
class ProposalRejectionSessions(unittest.IsolatedAsyncioTestCase):
 async def asyncSetUp(self):
  await CandidateSessionTests.asyncSetUp(self)
  self.policy.stop();self.policy=patch('app.discovery.guided.current_policy',return_value=adaptive.Policy(mode='candidate-support-v2',compatibility_version='compatibility-v2'));self.policy.start()
 async def asyncTearDown(self):await CandidateSessionTests.asyncTearDown(self)

 async def initial_result(self):
  for key in self.cards[:2]:await save_decision(self.db,self.user,key,'watched_liked',uuid4())
  state=await store.state(self.db,self.user)
  state=await store.update(self.db,self.user,state,state['intent'],[],reset=True)
  await self.db.commit()
  result=await guided.start(self.db,self.user,state['feed_revision'])
  self.assertEqual(result['status'],'READY')
  return state,result

 async def more(self,state):
  return await update_intent(IntentUpdate(version=state['version'],intent=DiscoveryIntent.model_validate(state['intent']),refresh=True),SimpleNamespace(id=self.user),self.db)

 async def test_real_refresh_excludes_result_from_feed_and_next_match_after_reload(self):
  state,result=await self.initial_result();rejected={c['id'] for c in result['final_items']}
  counts=(await self.db.execute(text('SELECT (SELECT count(*) FROM swipes) s,(SELECT count(*) FROM decision_receipts) r,(SELECT count(*) FROM watchlist) w'))).mappings().one()
  prefs=await store.preferences(self.db,self.user)
  public=await self.more(state)
  await self.db.close();self.db=self.sessions()
  fresh=await store.state(self.db,self.user)
  self.assertEqual(set(map(str,fresh['intent']['rejected_proposal_ids'])),rejected)
  from app.discovery.feed_page import page
  feed=await page(self.db,self.user,fresh['feed_revision'])
  self.assertFalse(rejected&{c['id'] for c in feed['items']})
  new=await guided.start(self.db,self.user,public['feed_revision'])
  self.assertFalse(rejected&{c['id'] for c in new['final_items']})
  self.assertEqual(await store.preferences(self.db,self.user),prefs)
  after=(await self.db.execute(text('SELECT (SELECT count(*) FROM swipes) s,(SELECT count(*) FROM decision_receipts) r,(SELECT count(*) FROM watchlist) w'))).mappings().one()
  self.assertEqual(dict(counts),dict(after))
  # A stale duplicate refresh must not create another set or acknowledge success.
  with self.assertRaises(HTTPException) as error:await self.more(state)
  self.assertEqual(error.exception.status_code,409)

 async def test_chosen_history_is_preserved_and_alternatives_excluded(self):
  state,result=await self.initial_result()
  chosen=await guided.finish(self.db,self.user,UUID(result['id']),UUID(result['final_items'][0]['id']))
  await self.more(state)
  restored=await guided.public(self.db,await guided.read(self.db,self.user,UUID(chosen['id'])))
  self.assertEqual(restored['chosen_content_id'],chosen['chosen_content_id'])
  self.assertEqual(restored['status'],'CHOSEN')

 async def test_refinement_preserves_and_explicit_reset_clears_search_refusals(self):
  state,result=await self.initial_result();await self.more(state)
  state=await store.state(self.db,self.user);old=state['intent']['rejected_proposal_ids']
  # Simulate a model omitting the new field; server keeps its own exclusions.
  draft=DiscoveryIntent(max_year=2020)
  state=await store.update(self.db,self.user,state,draft.model_dump(mode='json'),[])
  await self.db.commit();self.assertEqual(state['intent']['rejected_proposal_ids'],old)
  response=await reset(IntentUpdate(version=state['version'],intent=DiscoveryIntent()),SimpleNamespace(id=self.user),self.db)
  self.assertEqual(response['intent']['rejected_proposal_ids'],[])

 async def test_account_and_category_do_not_inherit_other_search_refusals(self):
  state,result=await self.initial_result();await self.more(state)
  other=await store.state(self.db,self.other)
  other=await store.update(self.db,self.other,other,DiscoveryIntent(rejected_proposal_ids=[self.cards[3]]).model_dump(mode='json'),[])
  self.assertEqual(other['intent']['rejected_proposal_ids'],[])
  current=await store.state(self.db,self.user)
  current=await store.update(self.db,self.user,current,DiscoveryIntent(category='tv').model_dump(mode='json'),[])
  self.assertEqual(current['intent']['rejected_proposal_ids'],[])

 async def test_exhausted_supported_pool_never_recycles_rejected_results(self):
  state,result=await self.initial_result();excluded=set()
  for _ in range(10):
   excluded.update(c['id'] for c in result['final_items'])
   await self.more(state);state=await store.state(self.db,self.user)
   result=await guided.start(self.db,self.user,state['feed_revision'])
   self.assertFalse(excluded&{c['id'] for c in result['final_items']})
   if result['status']!='READY':break
  self.assertNotEqual(result['status'],'READY')
  self.assertFalse(result['presentable'])

 async def test_transaction_rollback_does_not_save_rejections(self):
  state,result=await self.initial_result()
  await store.update(self.db,self.user,state,state['intent'],[],reset=True,skip_seen=True)
  await self.db.rollback()
  fresh=await store.state(self.db,self.user)
  self.assertEqual(fresh['intent'].get('rejected_proposal_ids',[]),[])
  self.assertEqual(fresh['feed_revision'],state['feed_revision'])

 async def test_chat_more_uses_same_search_local_refusals(self):
  from app.api.routes.discovery import _chat_impl
  from app.discovery.contracts import ChatRequest,ChatOperation
  from unittest.mock import AsyncMock
  state,result=await self.initial_result()
  rejected={c['id'] for c in result['final_items']}
  operation=ChatOperation(operation='more',assistant_message='Cerco altre proposte con questi criteri.')
  with patch('app.api.routes.discovery.converse',AsyncMock(return_value=(operation,{}))):
   response=await _chat_impl(ChatRequest(version=state['version'],message='Vorrei altre proposte con gli stessi criteri.',focus='independent'),self.user,self.db)
  fresh=await store.state(self.db,self.user)
  self.assertEqual(set(map(str,fresh['intent']['rejected_proposal_ids'])),rejected)
  self.assertNotEqual(fresh['feed_revision'],state['feed_revision'])
