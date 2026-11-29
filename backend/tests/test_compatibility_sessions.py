"""Current transaction/receipts/choice under the new index. Guarded disposable DB only."""
import os,unittest
from unittest.mock import patch
from app.discovery import adaptive,guided,store
from test_candidate_sessions import CandidateSessionTests
from app.discovery.decisions import save_decision
from uuid import uuid4
from sqlalchemy import text

@unittest.skipUnless(os.getenv('GAAS_TEST_POSTGRES')=='1','Guarded isolated DB required')
class CompatibilitySessionTests(CandidateSessionTests):
 async def test_choice_reuses_owned_validated_snapshot_and_commits_before_response(self):
  from sqlalchemy import event
  from uuid import UUID
  await self.reach_ready();view=await guided.public(self.db,await guided.read(self.db,self.user,self.sid));await self.db.commit()
  queries=[]
  def capture(conn,cursor,statement,parameters,context,many):queries.append(statement)
  event.listen(self.engine.sync_engine,'before_cursor_execute',capture)
  try:result=await guided.finish(self.db,self.user,self.sid,UUID(view['final_items'][0]['id']))
  finally:event.remove(self.engine.sync_engine,'before_cursor_execute',capture)
  self.assertLessEqual(len(queries),10)
  self.assertTrue(any('profiles' in q and 'FOR UPDATE' in q for q in queries))
  self.assertTrue(any('FOR UPDATE OF s' in q for q in queries))
  async with self.sessions() as other:
   stored=(await other.execute(text('SELECT status,chosen_content_id FROM discovery_sessions WHERE id=:id'),{'id':self.sid})).mappings().one()
  self.assertEqual(stored['status'],'CHOSEN');self.assertEqual(str(stored['chosen_content_id']),result['chosen_content_id'])
  self.assertEqual(result['final_items'][0]['affinity'],view['final_items'][0]['affinity'])

 async def test_choice_commit_failure_returns_no_confirmation_and_rolls_back_snapshot(self):
  from unittest.mock import AsyncMock
  from uuid import UUID
  await self.reach_ready();view=await guided.public(self.db,await guided.read(self.db,self.user,self.sid));await self.db.commit()
  with patch.object(self.db,'commit',AsyncMock(side_effect=RuntimeError('TEST ONLY lost commit'))):
   with self.assertRaises(RuntimeError):await guided.finish(self.db,self.user,self.sid,UUID(view['final_items'][0]['id']))
  await self.db.rollback()
  restored=await guided.public(self.db,await guided.read(self.db,self.user,self.sid,snapshot=True))
  self.assertEqual(restored['status'],'READY');self.assertIsNone(restored['chosen_content_id'])

 async def test_legacy_manual_choice_outside_visible_final_reloads_its_poster(self):
  from uuid import UUID
  await self.reach_ready()
  row=await guided.read(self.db,self.user,self.sid)
  outside=next(c for c in row['candidate_ids'] if c not in row['final_ids'] and c not in self.cards[:3] and c not in self.cards[10:15])
  # Previous dimension policy permits an explicit candidate outside its final3.
  with patch('app.discovery.guided.current_policy',return_value=adaptive.Policy()):
   self.db.info.clear()
   # Preserve a valid previous-policy READY envelope for the manual legacy path.
   legacy=await guided.select_final(self.db,row,advance_stability=True)
   legacy=await guided.select_final(self.db,legacy,advance_stability=True)
   await self.db.commit()
   result=await guided.finish(self.db,self.user,self.sid,outside)
  self.assertEqual(result['chosen_content_id'],str(outside))
  self.assertEqual(result['final_items'][0]['id'],str(outside))
  self.assertTrue(result['final_items'][0]['image_url'])

 async def asyncSetUp(self):
  await super().asyncSetUp();self.policy.stop();self.policy=patch('app.discovery.guided.current_policy',return_value=adaptive.Policy(mode='candidate-support-v2',compatibility_version='compatibility-v2'));self.policy.start()
 async def test_known_history_reaches_supported_result_without_eight_new_swipes_and_freezes_choice(self):
  for key in self.cards[:2]:await save_decision(self.db,self.user,key,'watched_liked',uuid4())
  state=await store.state(self.db,self.user);result=await guided.start(self.db,self.user,state['feed_revision'])
  self.assertEqual(result['decision_count'],0);self.assertEqual(result['status'],'READY');self.assertTrue(result['readiness']['historical_bootstrap']);self.assertEqual(result['readiness']['stable_updates'],0)
  proposal=result['final_items'][0];self.assertNotIn(proposal['id'],list(map(str,self.cards[:2])))
  score=proposal['affinity']['compatibility'];self.assertGreater(score['value'],50);self.assertEqual(score['version'],'compatibility-v2')
  from uuid import UUID
  chosen=await guided.finish(self.db,self.user,UUID(result['id']),UUID(proposal['id']))
  await self.db.execute(text("UPDATE user_preferences SET discovery_settings='{}'::jsonb WHERE user_id=:u"),{'u':self.user});await self.db.commit()
  restored=await guided.public(self.db,await guided.read(self.db,self.user,UUID(result['id'])))
  self.assertEqual(restored['status'],'CHOSEN');self.assertEqual(restored['final_items'][0]['affinity']['compatibility'],score)
 async def test_changed_judgment_invalidates_ready_and_weak_saves_do_not_replace_it(self):
  for key in self.cards[:2]:await save_decision(self.db,self.user,key,'watched_liked',uuid4())
  state=await store.state(self.db,self.user);result=await guided.start(self.db,self.user,state['feed_revision']);self.assertEqual(result['status'],'READY')
  await save_decision(self.db,self.user,self.cards[0],'watched_disliked',uuid4())
  from uuid import UUID
  restored=await guided.public(self.db,await guided.read(self.db,self.user,UUID(result['id'])))
  self.assertFalse(restored['presentable'])

 async def test_refinement_inherits_confirmed_evidence_without_stability_or_new_receipts(self):
  from app.discovery.contracts import DiscoveryIntent
  from uuid import UUID
  await self.reach_ready();state=await store.state(self.db,self.user)
  state=await store.update(self.db,self.user,state,DiscoveryIntent(max_year=2020).model_dump(mode='json'),[]);await self.db.commit()
  new=await guided.start(self.db,self.user,state['feed_revision'])
  self.assertEqual(new['decision_count'],8);self.assertEqual(new['readiness']['stable_updates'],0)
  self.assertTrue(new['presentable']);self.assertTrue(new['readiness']['historical_bootstrap'])
  self.assertEqual(await self.db.scalar(text('SELECT count(*) FROM decision_receipts WHERE session_id=:s'),{'s':UUID(new['id'])}),0)
 async def test_actual_chat_duration_answer_refines_and_inherits_without_model_or_fake_stability(self):
  from app.api.routes.discovery import _chat_impl
  from app.discovery.contracts import ChatRequest
  from unittest.mock import AsyncMock
  await self.reach_ready();before=await store.state(self.db,self.user)
  payload=ChatRequest(request_id=uuid4(),version=before['version'],focus='auto',message='Per questa ricerca ho al massimo 180 minuti. Mantieni gli altri criteri e non modificare i miei gusti permanenti.')
  with patch('app.api.routes.discovery.converse',AsyncMock(side_effect=AssertionError('No model needed'))):result=await _chat_impl(payload,self.user,self.db)
  self.assertEqual(result['state']['intent'],{**before['intent'],'max_minutes':180})
  updated=await guided.start(self.db,self.user,result['state']['feed_revision'])
  self.assertEqual(updated['decision_count'],8);self.assertEqual(updated['readiness']['stable_updates'],0)
  self.assertTrue(updated['presentable']);self.assertTrue(updated['readiness']['historical_bootstrap'])
  self.assertEqual(await self.db.scalar(text('SELECT count(*) FROM decision_receipts WHERE user_id=:u'),{'u':self.user}),8)

 async def test_a_consumed_canonical_duplicate_is_never_proposed_as_a_new_title(self):
  from app.discovery import guided
  from uuid import UUID
  await self.db.execute(text('UPDATE content SET title=(SELECT title FROM content WHERE id=:original),release_date=(SELECT release_date FROM content WHERE id=:original) WHERE id=:copy'),{'original':self.cards[0],'copy':self.cards[3]});await self.db.commit()
  for key in self.cards[:2]:await save_decision(self.db,self.user,key,'watched_liked',uuid4())
  state=await store.state(self.db,self.user);result=await guided.start(self.db,self.user,state['feed_revision'])
  self.assertNotIn(str(self.cards[3]),[c['id'] for c in result['final_items']])
 async def test_bookmark_changes_affinity_without_duplicate_effect_or_fake_strong_evidence(self):
  from app.api.routes.favorites import add_favorite
  from app.models.entities import Profile
  user=Profile(id=self.user)
  await add_favorite(self.cards[0],user,self.db);await add_favorite(self.cards[1],user,self.db)
  state=await store.state(self.db,self.user);result=await guided.start(self.db,self.user,state['feed_revision'])
  self.assertFalse(result['presentable'])
  repeated=await add_favorite(self.cards[0],user,self.db);self.assertFalse(repeated['created'])
  self.assertEqual(await self.db.scalar(text('SELECT count(*) FROM swipes WHERE user_id=:u'),{'u':self.user}),0)
