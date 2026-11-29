"""Candidate policy through actual transaction/receipt/session functions, isolated DB."""
import os,unittest
from unittest.mock import patch
from uuid import uuid4,UUID
from sqlalchemy import text
from fastapi import HTTPException
from app.discovery import adaptive,guided,store
from app.discovery.contracts import DiscoveryIntent
import test_guided as base

@unittest.skipUnless(os.getenv('GAAS_TEST_POSTGRES')=='1','Requires guarded isolated PostgreSQL')
class CandidateSessionTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        await base.GuidedTests.asyncSetUp(self)
        self.policy=patch('app.discovery.guided.current_policy',return_value=adaptive.Policy(mode='candidate-support-v1'));self.policy.start()
        a,b=uuid4(),uuid4()
        await self.db.execute(text("INSERT INTO genres(id,name) VALUES(:a,'Drama'),(:b,'Comedy')"),{'a':a,'b':b})
        await self.db.execute(text('INSERT INTO content_genres(content_id,genre_id) SELECT id,:g FROM content WHERE id=ANY(:ids)'),{'g':a,'ids':self.cards[:10]})
        await self.db.execute(text('INSERT INTO content_genres(content_id,genre_id) SELECT id,:g FROM content WHERE id=ANY(:ids)'),{'g':b,'ids':self.cards[10:]})
        await self.db.execute(text("UPDATE content SET original_language=CASE WHEN id=ANY(:ids) THEN 'it' ELSE 'en' END"),{'ids':self.cards[:10]})
        await self.db.execute(text("INSERT INTO movie_details(content_id,runtime_minutes) SELECT id,CASE WHEN original_language='it' THEN 90 ELSE 150 END FROM content"))
        await self.db.commit()
        from app.discovery.catalog import _vocabulary
        _vocabulary.pop(self.db.bind,None);self.db.info.pop('gaas_vocabulary',None)

    async def asyncTearDown(self):
        self.policy.stop();await base.GuidedTests.asyncTearDown(self)

    send=base.GuidedTests.send

    async def reach_ready(self):
        for index in [0,1,2,10,11,12,13,14]:result=await self.send(index,'interested' if index<10 else 'not_now')
        self.assertTrue(result['guided_session']['presentable']);return result

    async def test_candidate_result_receipt_reload_choose_and_chosen_history(self):
        saved=await self.reach_ready();before=saved['guided_session']['readiness']['stable_updates']
        view=await guided.public(self.db,await guided.read(self.db,self.user,self.sid))
        self.assertTrue(view['presentable']);self.assertEqual(view['readiness']['stable_updates'],before)
        with self.assertRaises(HTTPException):await guided.read(self.db,self.other,self.sid)
        chosen=await guided.finish(self.db,self.user,self.sid,UUID(view['final_items'][0]['id']))
        self.assertEqual(chosen['status'],'CHOSEN')
        with patch('app.discovery.guided.current_policy',return_value=adaptive.Policy()):
            historical=await guided.public(self.db,await guided.read(self.db,self.user,self.sid))
        self.assertEqual(historical['chosen_content_id'],chosen['chosen_content_id']);self.assertEqual(historical['status'],'CHOSEN')
        self.assertEqual(await self.db.scalar(text('SELECT count(*) FROM decision_receipts WHERE user_id=:u'),{'u':self.user}),8)

    async def test_legacy_policy_transition_get_and_duplicate_never_promote(self):
        with patch('app.discovery.guided.current_policy',return_value=adaptive.Policy()):await self.reach_ready()
        receipts=await self.db.scalar(text('SELECT count(*) FROM decision_receipts WHERE user_id=:u'),{'u':self.user})
        for _ in range(2):
            view=await guided.public(self.db,await guided.read(self.db,self.user,self.sid))
            self.assertFalse(view['presentable']);self.assertEqual(view['readiness']['stable_updates'],0)
        self.assertEqual(await self.db.scalar(text('SELECT count(*) FROM decision_receipts WHERE user_id=:u'),{'u':self.user}),receipts)
        same=await self.send(0,'interested');self.assertTrue(same['duplicate']);self.assertFalse(same['guided_session']['readiness']['ready'])
        self.assertEqual(same['guided_session']['readiness']['stable_updates'],0)
        first=await self.send(15,'not_now');self.assertEqual(first['guided_session']['readiness']['stable_updates'],1)
        second=await self.send(16,'not_now');self.assertTrue(second['guided_session']['presentable'])

    async def test_refinement_inherits_confirmed_evidence_without_stability_or_new_receipts(self):
        await self.reach_ready();state=await store.state(self.db,self.user)
        state=await store.update(self.db,self.user,state,DiscoveryIntent(max_year=2020).model_dump(mode='json'),[])
        await self.db.commit();new=await guided.start(self.db,self.user,state['feed_revision'])
        self.assertEqual(new['decision_count'],8);self.assertEqual(new['readiness']['stable_updates'],0);self.assertFalse(new['presentable'])
        self.assertEqual(await self.db.scalar(text('SELECT count(*) FROM decision_receipts WHERE session_id=:s'),{'s':UUID(new['id'])}),0)

    async def test_catalog_change_invalidates_ready_without_mutating_receipts(self):
        await self.reach_ready()
        await self.db.execute(text('DELETE FROM content_genres'));await self.db.commit()
        view=await guided.public(self.db,await guided.read(self.db,self.user,self.sid))
        self.assertFalse(view['presentable']);self.assertEqual(view['final_items'],[])
        self.assertEqual(await self.db.scalar(text('SELECT count(*) FROM decision_receipts WHERE user_id=:u'),{'u':self.user}),8)

    async def test_actual_chat_duration_answer_refines_and_inherits_without_model_or_fake_stability(self):
        from app.api.routes.discovery import _chat_impl
        from app.discovery.contracts import ChatRequest
        from unittest.mock import AsyncMock
        await self.reach_ready();before=await store.state(self.db,self.user)
        payload=ChatRequest(request_id=uuid4(),version=before['version'],focus='auto',message='Per questa ricerca ho al massimo 180 minuti. Mantieni gli altri criteri e non modificare i miei gusti permanenti.')
        with patch('app.api.routes.discovery.converse',AsyncMock(side_effect=AssertionError('No model needed for an exact duration answer'))):
            result=await _chat_impl(payload,self.user,self.db)
        self.assertEqual(result['state']['intent'],{**before['intent'],'max_minutes':180})
        updated=await guided.start(self.db,self.user,result['state']['feed_revision'])
        self.assertEqual(updated['decision_count'],8);self.assertEqual(updated['readiness']['stable_updates'],0)
        self.assertFalse(updated['presentable'])
        self.assertEqual(await self.db.scalar(text('SELECT count(*) FROM decision_receipts WHERE user_id=:u'),{'u':self.user}),8)

if __name__=='__main__':unittest.main()
