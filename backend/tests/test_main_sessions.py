"""Version 2 through owned persistence/choice with one supported proposal."""
import os,unittest
from unittest.mock import patch
from uuid import UUID
from fastapi import HTTPException
from app.discovery import guided,adaptive
import test_candidate_sessions as base

@unittest.skipUnless(os.getenv('GAAS_TEST_POSTGRES')=='1','Requires guarded disposable DB')
class MainSessionTests(base.CandidateSessionTests):
    async def asyncSetUp(self):
        await super().asyncSetUp();self.policy.stop();self.policy=patch('app.discovery.guided.current_policy',return_value=adaptive.Policy(mode='candidate-support-v2'));self.policy.start()

    async def test_one_supported_proposal_revalidates_choice_and_preserves_history(self):
        original=guided.ranked_candidates
        async def ranked(db,row,*,release_read=False):
            cards,ordered,ds,intent=await original(db,row,release_read=release_read)
            # Controlled ranking input only inside this isolated gate test.
            weak={str(x) for x in self.cards[15:17]}
            first=ordered[0];others=[c for c in ordered if c['id'] in weak and c['id']!=first['id']]
            return cards,[first,*others],ds,intent
        with patch('app.discovery.guided.ranked_candidates',side_effect=ranked):
            saved=await self.reach_ready();view=saved['guided_session']
            self.assertEqual(len(view['final_items']),1)
            with self.assertRaises(HTTPException) as refused:await guided.finish(self.db,self.user,self.sid,self.cards[15])
            self.assertEqual(refused.exception.status_code,409)
            chosen=await guided.finish(self.db,self.user,self.sid,UUID(view['final_items'][0]['id']))
        with patch('app.discovery.guided.current_policy',return_value=adaptive.Policy(mode='candidate-support-v1')):
            restored=await guided.public(self.db,await guided.read(self.db,self.user,self.sid))
        self.assertEqual(restored['chosen_content_id'],chosen['chosen_content_id']);self.assertEqual(restored['status'],'CHOSEN')
