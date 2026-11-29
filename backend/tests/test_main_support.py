"""Policy selection only: unchanged ranking/support thresholds and held-out data."""
import unittest
from dataclasses import replace
from app.discovery import adaptive
from app.discovery.contracts import DiscoveryIntent
from test_candidate_readiness import SUPPORT,walk
from test_varied_evidence import catalog,decisions
from evaluate_candidate_readiness import cases

MAIN=replace(SUPPORT,mode='candidate-support-v2')

class MainSupportTests(unittest.TestCase):
    def test_anonymized_historical_157_reproduces_original_support_and_one_safe_proposal(self):
        import json
        from pathlib import Path
        data=json.loads((Path(__file__).parent/'fixtures/main_support_157_v1.json').read_text(encoding='utf-8'))
        self.assertEqual(len(data['decisions']),157)
        features={c['id']:adaptive.features(c) for c in data['cards']}
        for mode,expected in [(SUPPORT,False),(MAIN,True)]:
            first=adaptive.readiness(data['decisions'],data['cards'],data['original_top'],DiscoveryIntent(),None,mode,features,advance_stability=False)
            p=adaptive.readiness(data['decisions'],data['cards'],data['original_top'],DiscoveryIntent(),{**first,'stable_updates':2},mode,features,advance_stability=False)
            self.assertEqual([(s['external_positive_titles'],s['contrary_titles']) for s in p['support']],[(10,3),(13,7),(15,7)])
            self.assertEqual(p['ready'],expected)
            if expected:self.assertEqual(p['supported_proposal_ids'],[data['original_top'][0]['id']])

    def test_new_frozen_evaluation_and_negative_controls(self):
        from evaluate_main_readiness import evaluate
        result=evaluate();self.assertEqual(result['failures'],[]);self.assertEqual(result['false_ready_controls'],0)
    def test_original_heldout_controls_and_ranking_remain_valid(self):
        for name,cards,ds,labels,wanted,expected,intent in cases():
            old=walk(cards,ds,intent,SUPPORT);new=walk(cards,ds,intent,MAIN)
            self.assertEqual(new['progress']['ready'],expected,name)
            self.assertEqual(old['ranked'],new['ranked'])
            if new['progress']['ready']:
                self.assertTrue(new['progress']['support'][0]['supported'])
                self.assertTrue(all(c['supported'] for c in new['progress']['support'] if c['content_id'] in new['progress']['supported_proposal_ids']))

    def test_one_two_three_proposals_and_no_promotion_of_a_weaker_leader(self):
        ds=decisions([0]*3,[1,2,3,1,2]);case=walk(catalog(),ds);ranked=case['ranked'];strong=[c for c in ranked if c['id'].startswith('0-')];weak=[c for c in ranked if not c['id'].startswith('0-')]
        for count in [1,2,3]:
            proposals=strong[:count]+weak[:3-count]
            def evaluate(policy):
                prior=adaptive.readiness(ds[:-1],case['eligible'],proposals,DiscoveryIntent(),None,policy,case['features'])
                return adaptive.readiness(ds,case['eligible'],proposals,DiscoveryIntent(),prior,policy,case['features'])
            progress=evaluate(MAIN)
            self.assertTrue(progress['ready']);self.assertEqual(len(progress['supported_proposal_ids']),count)
            self.assertEqual(evaluate(SUPPORT)['ready'],count==3)
        proposals=[weak[0],*strong[:2]]
        prior=adaptive.readiness(ds[:-1],case['eligible'],proposals,DiscoveryIntent(),None,MAIN,case['features'])
        progress=adaptive.readiness(ds,case['eligible'],proposals,DiscoveryIntent(),prior,MAIN,case['features'])
        self.assertFalse(progress['ready']);self.assertIn('insufficient_candidate_support',progress['missing_reasons'])

    def test_version_transition_and_get_cannot_supply_stability(self):
        ds=decisions([0]*3,[1,2,3,1,2]);case=walk(catalog(),ds)
        progress=adaptive.readiness(ds,case['eligible'],case['ranked'],DiscoveryIntent(),case['progress'],MAIN,case['features'],advance_stability=False)
        self.assertFalse(progress['ready']);self.assertEqual(progress['stable_updates'],0)
        self.assertNotEqual(adaptive.policy_signature(MAIN),adaptive.policy_signature(SUPPORT))

    def test_like_bonus_is_1_point_5_and_an_unseen_better_focused_title_can_lead(self):
        from test_algorithm_audit import card
        from app.discovery.contracts import DurablePreferences
        cards=[card(str(i),title='TEST DISTINCT '+str(i),genres=['Drama']+(['Comedy'] if i<3 else []),tags=['rare-courtroom','rare-witness'] if i<4 else ['common-other'],language='it',runtime_minutes=95,release_year=2000,release_date='2000-01-01') for i in range(40)]
        ds=[{'content_id':str(i),'decision_kind':'interested' if i<3 else 'not_now'} for i in [0,1,2,4,5,6,7,8]]
        intent=DiscoveryIntent(genres=['Drama']);ranked=adaptive.rank(cards,DurablePreferences(),{},intent,ds,'novelty-test')
        self.assertEqual(ranked[0]['id'],'3') # unseen, no manual rank promotion
        liked=next(c for c in ranked if c['id']=='0');unseen=ranked[0]
        self.assertEqual(next(p['value'] for p in liked['affinity']['contributions'] if p['source']=='direct_interest'),1.5)
        self.assertFalse(any(p['source']=='direct_interest' for p in unseen['affinity']['contributions']))
        result=walk(cards,ds,intent,MAIN);self.assertTrue(result['progress']['ready']);self.assertEqual(result['ranked'][0]['id'],'3');self.assertGreaterEqual(result['progress']['support'][0]['external_positive_titles'],2)

    def test_real_filtered_comedy_counterexample_stays_blocked_even_with_all_possible_anchors(self):
        import json
        from pathlib import Path
        data=json.loads((Path(__file__).parent/'fixtures/main_support_filtered_comedy.json').read_text(encoding='utf-8'))
        from app.discovery.candidate_support import support_for_candidates
        cards=data['cards'];features={c['id']:adaptive.features(c) for c in cards}
        self.assertEqual(len(cards),37);self.assertEqual(len(data['decisions']),10)
        all_positive=[{'content_id':c['id'],'decision_kind':'interested'} for c in cards]
        maximum=support_for_candidates(all_positive,cards,data['original_top'],features)
        self.assertEqual(maximum[0]['external_positive_titles'],0)
        first=adaptive.readiness(data['decisions'],cards,data['original_top'],DiscoveryIntent.model_validate(data['intent']),None,MAIN,features,advance_stability=False)
        current=adaptive.readiness(data['decisions'],cards,data['original_top'],DiscoveryIntent.model_validate(data['intent']),{**first,'stable_updates':2},MAIN,features,advance_stability=False)
        self.assertFalse(current['ready']);self.assertIsNone(current['question_axis']);self.assertEqual(current['missing_reasons'],['insufficient_candidate_support'])
        self.assertEqual([(c['external_positive_titles'],c['contrary_titles']) for c in current['support']],[(0,0),(3,0),(0,0)])
