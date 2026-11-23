"""Synthetic sequences confined to tests. No provider or production database."""
import unittest
from app.discovery.adaptive import rank,readiness,features
from app.discovery.contracts import DiscoveryIntent,DurablePreferences

def card(i,**values):
    return {'id':str(i),'title':f'TEST ONLY {i}','content_type':'movie','genres':['Drama'],'tags':['journey'],'runtime_minutes':90,'language':'it','release_year':2000,'popularity':0,**values}

class AdaptiveTests(unittest.TestCase):
    def setUp(self):
        self.cards=[card(i) if i<10 else card(i,genres=['Comedy'],language='en',runtime_minutes=150,release_year=2020,tags=['other']) for i in range(30)];self.intent=DiscoveryIntent();self.prefs=DurablePreferences()
    def evaluate(self,decisions,previous=None):
        ranked=rank(self.cards,self.prefs,{},self.intent,decisions,'test')
        rejected={str(d['content_id']) for d in decisions if d['decision_kind']=='not_now'}
        ranked=[c for c in ranked if c['id'] not in rejected]
        return readiness(decisions,self.cards,ranked,self.intent,previous),ranked
    def test_eight_is_a_safeguard_not_an_automatic_match(self):
        ds=[{'content_id':str(i),'decision_kind':'interested'} for i in range(8)]
        state,_=self.evaluate(ds);self.assertFalse(state['ready']);self.assertEqual(state['stable_updates'],1)
        state,_=self.evaluate(ds,state);self.assertFalse(state['ready']);self.assertEqual(state['stable_updates'],1)
    def test_coherent_sequences_need_a_distinct_later_update(self):
        ds=[{'content_id':str(i),'decision_kind':'interested'} for i in range(8)]
        first,ranked=self.evaluate(ds)
        # Keep the leading set stable while adding one genuinely distinct signal.
        next_id=next(c['id'] for c in ranked if c['id'] not in first['top_ids'] and int(c['id'])>=10)
        second,_=self.evaluate(ds+[{'content_id':next_id,'decision_kind':'not_now'}],first)
        self.assertTrue(second['ready']);self.assertEqual(second['stable_updates'],2)
        self.assertGreaterEqual(len(second['dimensions']),2)
    def test_many_negative_decisions_do_not_force_a_match(self):
        state,_=self.evaluate([{'content_id':str(i),'decision_kind':'not_now'} for i in range(20)])
        self.assertFalse(state['ready']);self.assertTrue(state['question'])
    def test_divergent_interests_are_not_invented_as_coherent(self):
        self.cards=[card(i,genres=[f'genre{i}'],tags=[f'tag{i}'],runtime_minutes=30+30*i,language=f'lang{i}',release_year=1900+10*i) for i in range(9)]
        state,_=self.evaluate([{'content_id':str(i),'decision_kind':'interested'} for i in range(8)])
        self.assertEqual(state['dimensions'],[]);self.assertFalse(state['ready'])
    def test_precise_chat_supplies_dimensions_but_not_the_decision_minimum(self):
        self.intent=DiscoveryIntent(genres=['Drama'],max_minutes=120,languages=['it'])
        state,_=self.evaluate([{'content_id':str(i),'decision_kind':'interested'} for i in range(7)])
        self.assertFalse(state['ready']);self.assertIn('duration',state['dimensions'])
    def test_retry_does_not_add_decisions_or_stability(self):
        ds=[{'content_id':str(i),'decision_kind':'interested'} for i in range(8)]
        state,_=self.evaluate(ds);repeat,_=self.evaluate(ds+[ds[0]],state)
        self.assertEqual(repeat['informative_decisions'],8);self.assertEqual(repeat['stable_updates'],state['stable_updates'])
    def test_unshown_title_can_rank_first_and_explanations_sum_to_score(self):
        self.cards=[card(0,tags=['a']),card(1,tags=['b']),card(2,tags=['a','b'])]
        ranked=rank(self.cards,self.prefs,{},self.intent,[{'content_id':'0','decision_kind':'interested'},{'content_id':'1','decision_kind':'interested'}],'test')
        self.assertEqual(ranked[0]['id'],'2')
        for c in ranked:self.assertAlmostEqual(sum(p['value'] for p in c['affinity']['contributions']),c['affinity']['score'],places=3)
    def test_one_discard_is_weak_evidence_not_a_genre_ban(self):
        ds=[{'content_id':'0','decision_kind':'not_now'}]
        _,ranked=self.evaluate(ds)
        self.assertTrue(any(c['genres']==['Drama'] for c in ranked));self.assertNotIn('0',[c['id'] for c in ranked])
    def test_direction_change_starts_fresh_stability(self):
        state,_=self.evaluate([{'content_id':str(i),'decision_kind':'interested'} for i in range(9)])
        state['stable_updates']=5
        fresh,_=self.evaluate([])
        self.assertFalse(fresh['ready']);self.assertEqual(fresh['informative_decisions'],0)

    def test_universal_catalog_attribute_is_not_discriminating_evidence(self):
        self.cards=[card(i,language='en',release_year=2000,genres=[],tags=[],runtime_minutes=None) for i in range(30)]
        state,_=self.evaluate([{'content_id':str(i),'decision_kind':'interested'} for i in range(9)])
        self.assertEqual(state['dimensions'],[]);self.assertFalse(state['ready'])

    def test_precise_filters_and_catalog_popularity_do_not_turn_only_discards_into_a_match(self):
        self.intent=DiscoveryIntent(genres=['Drama'],max_minutes=120,languages=['it'])
        self.cards=[card(i,popularity=100000) for i in range(30)]
        ds=[{'content_id':str(i),'decision_kind':'not_now'} for i in range(8)]
        first,_=self.evaluate(ds)
        second,_=self.evaluate(ds+[{'content_id':'8','decision_kind':'not_now'}],first)
        self.assertFalse(second['ready']);self.assertTrue(second['question'])
