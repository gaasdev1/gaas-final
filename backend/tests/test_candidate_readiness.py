"""Development cases for the frozen support formula; no DB/provider/model calls."""
import unittest
from copy import deepcopy
from app.discovery import adaptive
from app.discovery.contracts import DiscoveryIntent,DurablePreferences
from app.discovery.ranking import hard_match
from test_algorithm_audit import NOW
from test_varied_evidence import catalog,decisions

SUPPORT=adaptive.Policy(mode='candidate-support-v1')

def walk(cards,records,intent=None,policy=SUPPORT,seed='development-candidate-v1'):
    intent=intent or DiscoveryIntent();previous=None;first=None;history=[]
    eligible=[c for c in cards if c.get('title') and c.get('image_url') and hard_match(c,intent,'IT',14,now=NOW)]
    features={str(c['id']):adaptive.features(c) for c in eligible}
    for count in range(1,len(records)+1):
        ds=records[:count];rejected={str(d['content_id']) for d in ds if d['decision_kind']=='not_now'}
        ranked=adaptive.diverse_final([c for c in adaptive.rank(eligible,DurablePreferences(),{},intent,ds,seed,feature_by_id=features) if c['id'] not in rejected])
        previous=adaptive.readiness(ds,eligible,ranked,intent,previous,policy,features)
        history.append(previous)
        if previous['ready'] and first is None:first=count
    return {'progress':previous,'first_ready':first,'ranked':ranked,'eligible':eligible,'features':features,'history':history}

class CandidateReadinessTests(unittest.TestCase):
    def test_operation_local_preparation_matches_full_reference(self):
        from reference_support_v1 import support_for_candidates as reference
        from app.discovery.candidate_support import support_for_candidates
        from evaluate_candidate_readiness import cases
        for name,cards,records,labels,wanted,expected,intent in cases():
            case=walk(cards,records,intent)
            self.assertEqual(support_for_candidates(records,case['eligible'],case['ranked'],case['features']),
                             reference(records,case['eligible'],case['ranked'],case['features']),name)
    def test_nonselective_explicit_fields_do_not_supply_candidate_support_even_with_stable_ranking(self):
        records=decisions([0,1,2,3]*2,[0,0])
        intent=DiscoveryIntent(max_minutes=360,min_year=1900)
        self.assertTrue(walk(catalog(),records,intent,adaptive.Policy())['progress']['ready'])
        self.assertFalse(walk(catalog(),records,intent)['progress']['ready'])

    def test_replacement_matches_full_recalculation_and_does_not_count_an_extra_title(self):
        records=decisions([0]*3,[1,2,3,1,2]);replacement={'content_id':'0-0','decision_kind':'not_now'}
        appended=walk(catalog(),records+[replacement])['progress']
        replaced=walk(catalog(),[replacement if d['content_id']=='0-0' else d for d in records])['progress']
        self.assertEqual(appended['support'],replaced['support'])
        self.assertEqual(appended['informative_decisions'],replaced['informative_decisions'])
        self.assertFalse(appended['ready'])
    def test_concentrated_and_balanced_tastes_have_external_support_without_global_majority(self):
        for records in [decisions([0,0,0],[1,2,3,1,2]),decisions([0,1,0,1,0,1],[2,3]),decisions([0,1,2]*3,[3,3,3])]:
            result=walk(catalog(),records)
            self.assertTrue(result['progress']['ready'])
            self.assertTrue(all(c['external_positive_titles']>=2 for c in result['progress']['support']))
        balanced=decisions([0,1,0,1,0,1],[2,3])
        self.assertFalse(walk(catalog(),balanced,policy=adaptive.Policy())['progress']['ready'])
        self.assertEqual(walk(catalog(),balanced)['first_ready'],8)

    def test_contradictions_two_weak_interests_discards_and_explicit_fields_do_not_bypass_support(self):
        for records,intent in [(decisions([],[0,1,2,3]*2),None),(decisions([0,1],[2,3]*3),None),
          (decisions([0]*3,[0]*3+[1,2]),None),(decisions([0,1,2,3]*2),DiscoveryIntent(max_minutes=360,min_year=1900))]:
            self.assertFalse(walk(catalog(),records,intent)['progress']['ready'])

    def test_many_generic_tags_popularity_and_missing_metadata_never_supply_support(self):
        records=decisions([0]*3,[1,2,3,1,2])
        for cards in [[dict(c,genres=[],tags=['movie','story','drama']*40,popularity=1e9) for c in catalog()],
                      [dict(c,language=None,runtime_minutes=None,release_year=None,tags=[]) for c in catalog()]]:
            self.assertFalse(walk(cards,records)['progress']['ready'])

    def test_duplicate_ids_and_title_aliases_are_not_independent_evidence(self):
        records=[{'content_id':'0-0','decision_kind':'interested'}]*8
        self.assertEqual(walk(catalog(),records)['progress']['informative_decisions'],1)
        cards=[dict(c,title='TEST SAME TITLE') if c['id'].startswith('0-') else c for c in catalog()]
        self.assertFalse(walk(cards,decisions([0]*3,[1,2,3,1,2]))['progress']['ready'])

    def test_repeated_reads_duplicates_and_policy_change_cannot_add_stability(self):
        cards=catalog();records=decisions([0,1,0,1,0,1],[2,3]);case=walk(cards,records);prior=case['progress']
        for ds in [records,records+[records[-1]]]:
            current=adaptive.readiness(ds,case['eligible'],case['ranked'],DiscoveryIntent(),prior,SUPPORT,case['features'],advance_stability=False)
            self.assertEqual(current['stable_updates'],prior['stable_updates'])
        old=walk(cards,records,policy=adaptive.Policy())['progress']
        new=adaptive.readiness(records,case['eligible'],case['ranked'],DiscoveryIntent(),old,SUPPORT,case['features'],advance_stability=False)
        self.assertEqual(new['stable_updates'],0);self.assertFalse(new['ready'])

    def test_questions_discriminate_actual_candidates_and_do_not_assume_a_title(self):
        from app.discovery.candidate_support import discriminating_question
        cards=catalog();features={c['id']:adaptive.features(c) for c in cards}
        axis,question=discriminating_question([cards[i] for i in [0,30,60,90]],features,DiscoveryIntent())
        self.assertIsNotNone(axis);self.assertNotIn('questo titolo',question)
        self.assertEqual(discriminating_question(cards[:20],features,DiscoveryIntent()),(None,None))
        axis,_=discriminating_question([cards[i] for i in [0,30,60,90]],features,DiscoveryIntent(max_minutes=360))
        self.assertNotEqual(axis,'duration')

    def test_catalog_changes_recompute_support_and_do_not_mutate_ranking(self):
        records=decisions([0]*3,[1,2,3,1,2]);case=walk(catalog(),records);before=deepcopy(case['ranked'])
        reduced=[dict(c,tags=[],genres=[]) for c in case['eligible']]
        progress=adaptive.readiness(records,reduced,case['ranked'],DiscoveryIntent(),case['progress'],SUPPORT,advance_stability=False)
        self.assertFalse(progress['ready']);self.assertEqual(before,case['ranked'])

if __name__=='__main__':unittest.main()
