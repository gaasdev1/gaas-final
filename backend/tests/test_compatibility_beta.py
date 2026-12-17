"""Hand-authored product properties; synthetic metadata, no user-satisfaction labels."""
import unittest
from app.discovery.compatibility import CompatibilityIndex,WEIGHT_VARIANTS
from app.discovery.contracts import DiscoveryIntent,DurablePreferences
from app.discovery.ranking import hard_match

def card(key,genres=('Drama',),tags=('courtroom','witness'),minutes=95,year=2000,language='it',title=None):
 return {'id':key,'title':title or 'TEST '+key,'content_type':'movie','genres':list(genres),'tags':list(tags),'runtime_minutes':minutes,'release_year':year,'release_date':str(year)+'-01-01','language':language,'is_adult':False,'image_url':'https://example.test/poster.jpg','affinity':{'score':0,'version':'TEST','reasons':[]}}
def signal(key,kind='watched_liked',saved=False):return {'content_id':key,'decision_kind':kind,'saved':saved}
def indexed(cards,signals=(),decisions=(),intent=None,prefs=None,weights=None,consumed=()):return CompatibilityIndex(cards,prefs or DurablePreferences(),intent or DiscoveryIntent(),signals,decisions,consumed,weights=weights)

class CompatibilityDevelopment(unittest.TestCase):
 def test_current_search_ignores_historical_interests_but_uses_confirmed_current_evidence(self):
  from app.discovery.adaptive import Policy,readiness
  for category in ('movie','tv'):
   with self.subTest(category=category):
    cards=[dict(card(k),content_type=category) for k in ('old1','old2','new1','new2','candidate')]
    history=[signal('old1','interested'),signal('old2','interested')]
    current=[dict(signal('new1','interested'),inherited=True),signal('new2','interested')]
    intent=DiscoveryIntent(category=category,personalization='current_search')
    policy=Policy(compatibility_version='compatibility-v2')
    fresh=indexed(cards,history,intent=intent,prefs=DurablePreferences(favorite_genres=['Drama']))
    self.assertEqual(fresh.digest,indexed(cards,intent=intent).digest)
    untouched=fresh.order(cards[-1:])
    self.assertFalse(readiness([],cards,untouched,intent,policy=policy,history_bootstrap=True)['ready'])
    result=indexed(cards,history,current,intent=intent).order(cards[-1:])
    support=result[0]['affinity']['support']
    self.assertTrue(support['supported'])
    self.assertEqual(support['historical_positive_titles'],0)
    self.assertEqual({entry['content_id'] for entry in support['positive_anchors']},{'new1','new2'})
    for mode in ('usual','explore'):
     baseline=DiscoveryIntent(category=category,personalization=mode)
     ranked=indexed(cards,history,intent=baseline).order(cards[-1:])
     self.assertTrue(readiness([],cards,ranked,baseline,policy=policy,history_bootstrap=True)['ready'])

 def test_genre_change_prioritizes_distinctive_current_swipes_without_creating_support(self):
  old_tags=('ballroom','rendezvous')
  new_tags=('armored truck','security vault')
  mixed=card('mixed',('Action','Romance'),old_tags)
  heist=card('heist',('Action',),new_tags)
  corpus=[mixed,heist,card('old1',('Action','Romance'),old_tags),card('old2',('Action','Romance'),old_tags),
          card('fresh',('Action',),new_tags),card('generic',('Action',),())]
  history=[signal('old1'),signal('old2')]
  fresh=signal('fresh','interested')
  intent=DiscoveryIntent(genres=['Action'])
  targets=[mixed,heist]
  def ordered(focused,decisions=(),signals=history):
   return CompatibilityIndex(corpus,DurablePreferences(),intent,signals,decisions,prioritize_current_search=focused).order(targets)
  def top(ranked):return ranked[0]['id']
  self.assertEqual(top(ordered(True)),top(ordered(False)))
  self.assertEqual(top(ordered(False,[fresh])),'mixed')
  ranked=ordered(True,[fresh])
  self.assertEqual(top(ranked),'heist')
  self.assertEqual({c['id']:c['affinity']['support'] for c in ranked},
                   {c['id']:c['affinity']['support'] for c in ordered(False,[fresh])})
  self.assertEqual(top(ordered(True,[dict(fresh,inherited=True)])),'heist')
  self.assertEqual(top(ordered(True,signals=[*history,fresh])),'mixed')
  generic=signal('generic','interested')
  self.assertEqual(top(ordered(True,[generic])),top(ordered(False,[generic])))
  self.assertFalse(any(c['affinity']['support']['supported'] for c in ordered(True,[fresh],[])))

 def test_interests_change_the_score_without_fake_growth_or_an_unreachable_85_gate(self):
  cards=[card(k) for k in ['a','b','c','negative','candidate']]
  intent=DiscoveryIntent(genres=['Drama']);prefs=DurablePreferences(favorite_genres=['Drama'])
  def value(ds):return indexed(cards,decisions=ds,intent=intent,prefs=prefs).score(cards[-1])['value']
  a=[signal('a','interested')];ab=a+[signal('b','interested')]
  self.assertLess(value([]),value(a));self.assertLess(value(a),value(ab))
  self.assertEqual(value(ab),82.5)
  self.assertEqual(value(ab+[signal('c','interested')]),82.5)
  self.assertLess(value(ab+[signal('negative','not_now')]),82.5)
 def test_operation_memo_preserves_each_title_request_and_self_exclusion(self):
  cards=[card('a'),card('b'),card('c'),card('d',minutes=140),card('e',year=2025),card('f',language='en')]
  engine=indexed(cards,[signal('a'),signal('b')],intent=DiscoveryIntent(max_minutes=100,max_year=2020,languages=['it']))
  engine._memo_enabled=True
  for c in cards:
   self.assertEqual(engine.score(c),engine._score(c))
   self.assertEqual(engine.support(c),engine._support(c))
  engine.order(cards);engine._memo_enabled=True
  copied=engine.score(cards[2]);copied['components'][0]['points']=-999
  copied=engine.support(cards[2]);copied['positive_anchors'].clear()
  self.assertEqual(engine.score(cards[2]),engine._score(cards[2]))
  self.assertEqual(engine.support(cards[2]),engine._support(cards[2]))
  # A second operation with changed evidence cannot inherit a cached result.
  changed=indexed(cards,[signal('a','watched_disliked'),signal('b','watched_disliked')],intent=engine.intent)
  self.assertNotEqual(engine.score(cards[2]),changed.score(cards[2]))

 def test_weights_compare_same_declared_cases_and_conflict_rule(self):
  cards=[card('a'),card('b'),card('positive'),card('unknown',('Comedy',),('school','holiday'))]
  for name,weights in WEIGHT_VARIANTS.items():
   engine=indexed(cards,[signal('a','watched_disliked'),signal('b','watched_disliked')],prefs=DurablePreferences(favorite_genres=['Drama']),weights=weights)
   self.assertLess(engine.score(cards[2])['value'],engine.score(cards[3])['value'],name)
 def test_positive_judgments_outside_runtime_support_an_unseen_title(self):
  cards=[card('a',minutes=140),card('b',minutes=180),card('unseen')];engine=indexed(cards,[signal('a'),signal('b')],intent=DiscoveryIntent(max_minutes=100),consumed=['a','b'])
  self.assertTrue(engine.support(cards[2])['supported']);self.assertFalse(hard_match(cards[0],engine.intent,'IT',14));self.assertTrue(hard_match(cards[2],engine.intent,'IT',14))
 def test_saved_only_and_neutral_consumption_never_supply_strong_support(self):
  cards=[card('a'),card('b'),card('c')]
  for signals,consumed in [([signal('a',None,True),signal('b',None,True)],[]),([signal('a',None,True),signal('b',None,True)],['a','b'])]:
   engine=indexed(cards,signals,consumed=consumed);self.assertFalse(engine.support(cards[2])['supported'])
   if consumed:self.assertEqual(engine.score(cards[2])['coverage'],0)
 def test_current_discard_is_contextual_and_not_global_aversion(self):
  cards=[card('a'),card('b'),card('c')];signals=[signal('a','not_now'),signal('b','not_now')]
  self.assertEqual(indexed(cards,signals).score(cards[2])['coverage'],0)
  current=indexed(cards,signals,signals);self.assertLess(current.score(cards[2])['value'],50);self.assertFalse(current.support(cards[2])['supported'])
 def test_canonical_duplicates_and_direct_interest_do_not_support_themselves(self):
  cards=[card('a'),card('copy',title='TEST a'),card('b'),card('c')]
  self.assertEqual(indexed(cards,[signal('a'),signal('copy')]).support(cards[2])['external_positive_titles'],1)
  ds=[signal('a','interested'),signal('b','interested')];self.assertFalse(indexed(cards,decisions=ds).support(cards[0])['supported'])
  ds.append(signal('c','interested'));self.assertTrue(indexed(cards,decisions=ds).support(cards[0])['supported'])
 def test_judgment_replacement_and_retry_add_no_delta(self):
  cards=[card('a'),card('b'),card('c')];one=[signal('a'),signal('b')]
  self.assertEqual(indexed(cards,one).score(cards[2]),indexed(cards,one+one).score(cards[2]))
  replaced=indexed(cards,[signal('a','watched_disliked'),signal('b')]);self.assertEqual(replaced.support(cards[2])['external_positive_titles'],1)
  self.assertFalse(replaced.support(cards[2])['supported'])
 def test_multiple_taste_families_do_not_dilute_one_another(self):
  cards=[card('a'),card('b'),card('drama'),card('x',('Animation',),('space','robot')),card('y',('Animation',),('space','robot')),card('anime',('Animation',),('space','robot'))]
  engine=indexed(cards,[signal(k) for k in ['a','b','x','y']]);self.assertTrue(engine.support(cards[2])['supported']);self.assertTrue(engine.support(cards[5])['supported']);self.assertEqual(engine.score(cards[2])['value'],engine.score(cards[5])['value'])
 def test_filter_prevalence_never_erases_support_and_context_is_optional(self):
  cards=[card('a',minutes=180,year=1950,language='ko'),card('b',minutes=160,year=1970,language='en'),card('c')];engine=indexed(cards,[signal('a'),signal('b')],intent=DiscoveryIntent(genres=['Drama'],max_minutes=100,languages=['it']))
  self.assertTrue(engine.support(cards[2])['supported'])
  broad=indexed(cards,[signal('a'),signal('b')]);self.assertEqual(broad.support(cards[2])['external_positive_titles'],engine.support(cards[2])['external_positive_titles'])
 def test_two_positive_one_contrary_blocks_and_three_positive_one_contrary_passes(self):
  cards=[card(k) for k in 'abcde'];signals=[signal('a'),signal('b'),signal('c','watched_disliked')]
  self.assertFalse(indexed(cards,signals).support(cards[4])['supported']);self.assertTrue(indexed(cards,signals+[signal('d')]).support(cards[4])['supported'])
 def test_missing_metadata_is_neutral_not_elevated_personal_affinity(self):
  cards=[card('a',(),()),card('b',(),()),card('c',(),())];engine=indexed(cards,[signal('a'),signal('b')]);self.assertIsNone(engine.score(cards[2])['value']);self.assertFalse(engine.support(cards[2])['supported'])
 def test_explanation_is_exact_and_popularity_or_page_position_do_not_change_index(self):
  cards=[card('a'),card('b'),card('c')];engine=indexed(cards,[signal('a'),signal('b')]);score=engine.score(cards[2]);self.assertEqual(score['value'],round(50+sum(c['points'] for c in score['components']),1));self.assertLess(score['value'],100)
  self.assertEqual(score,engine.score(dict(cards[2],popularity=100000,page_position=1)))
 def test_more_tags_and_duplicate_tags_never_create_an_automatic_bonus(self):
  cards=[card('a'),card('b'),card('c')];engine=indexed(cards,[signal('a'),signal('b')]);original=engine.score(cards[2])['value'];self.assertEqual(original,engine.score(dict(cards[2],tags=cards[2]['tags']*10))['value']);self.assertLessEqual(engine.score(dict(cards[2],tags=cards[2]['tags']+[str(i) for i in range(100)]))['value'],original)

# Held-out expectations declared independently: no model-generated relevance labels.
class CompatibilityHeldOut(unittest.TestCase):
 def test_independent_music_and_western_families_support_new_titles(self):
  cards=[card('p',('Music',),('piano','concert'),year=1958,language='fr'),card('q',('Music',),('piano','concert'),year=2020,language='ja'),card('new',('Music',),('piano','concert')),card('w',('Western',),('sheriff','ranch'))]
  engine=indexed(cards,[signal('p'),signal('q')]);self.assertTrue(engine.support(cards[2])['supported']);self.assertFalse(engine.support(cards[3])['supported']);self.assertGreater(engine.score(cards[2])['value'],engine.score(cards[3])['value'] or 50)
 def test_only_weak_actions_and_only_discards_stay_negative_controls(self):
  cards=[card(str(i),('Documentary',),('ocean','coral')) for i in range(12)]
  for records in [[signal(str(i),None,True) for i in range(10)],[signal(str(i),'not_now') for i in range(10)]]:
   engine=indexed(cards,records,records);self.assertFalse(engine.support(cards[11])['supported'])
 def test_requested_family_excludes_unrelated_shared_side_genres(self):
  cards=[card('a',('Comedy',),('school','holiday')),card('b',('Comedy',),('school','holiday')),card('drama',('Drama','Comedy'),('courtroom','witness'))]
  engine=indexed(cards,[signal('a'),signal('b')],intent=DiscoveryIntent(genres=['Drama']));self.assertFalse(engine.support(cards[2])['supported'])
 def test_real_filtered_comedy_37_10_no_longer_has_impossible_support(self):
  import json
  from pathlib import Path
  data=json.loads((Path(__file__).parent/'fixtures/main_support_filtered_comedy.json').read_text(encoding='utf-8'));cards=data['cards'];engine=indexed(cards,decisions=data['decisions'],intent=DiscoveryIntent.model_validate(data['intent']));leader=next(c for c in cards if c['id']==data['original_top'][0]['id']);self.assertTrue(engine.support(leader)['supported']);self.assertGreaterEqual(engine.support(leader)['external_positive_titles'],2)
 def test_novel_content_can_lead_and_the_most_supported_is_not_forced_to_be_the_old_leader(self):
  cards=[card('a'),card('b'),card('new')];engine=indexed(cards,decisions=[signal('a','interested'),signal('b','interested')]);ordered=engine.order(cards);self.assertEqual(ordered[0]['id'],'new');self.assertTrue(ordered[0]['affinity']['support']['supported'])
 def test_changed_public_metadata_invalidates_cached_features(self):
  cards=[card('a'),card('b'),card('c')];before=indexed(cards,[signal('a'),signal('b')]);changed=[*cards[:2],card('c',('Horror',),('vampire','blood'))];after=indexed(changed,[signal('a'),signal('b')]);self.assertNotEqual(before.digest,after.digest);self.assertFalse(after.support(changed[2])['supported'])


class CompatibilityReadinessProperties(unittest.TestCase):
 def test_history_ready_can_revalidate_active_then_ready_after_confirmed_updates(self):
  from app.discovery.adaptive import Policy,readiness
  cards=[card(k) for k in 'abcde'];policy=Policy(mode='candidate-support-v2',compatibility_version='compatibility-v2');intent=DiscoveryIntent()
  ranked=indexed(cards,[signal('a'),signal('b')]).order(cards[2:])
  created=readiness([],cards,ranked,intent,policy=policy,advance_stability=False,history_bootstrap=True)
  self.assertTrue(created['ready'])
  changed=lambda revision:[dict(c,affinity={**c['affinity'],'compatibility':{**c['affinity']['compatibility'],'evidence_revision':revision}}) for c in ranked]
  first=readiness([],cards,changed('confirmed-1'),intent,created,policy,advance_stability=True)
  second=readiness([],cards,changed('confirmed-2'),intent,first,policy,advance_stability=True)
  self.assertFalse(first['ready']);self.assertTrue(second['ready'])
 def test_get_never_bootstraps_and_history_bootstrap_does_not_invent_stability(self):
  from app.discovery.adaptive import Policy,readiness
  cards=[card('a'),card('b'),card('c'),card('d')];engine=indexed(cards,[signal('a'),signal('b')]);ordered=engine.order(cards[2:]);policy=Policy(mode='candidate-support-v2',compatibility_version='compatibility-v2');intent=DiscoveryIntent()
  read=readiness([],cards,ordered,intent,policy=policy,advance_stability=False);self.assertFalse(read['ready']);self.assertEqual(read['stable_updates'],0)
  created=readiness([],cards,ordered,intent,policy=policy,advance_stability=False,history_bootstrap=True);self.assertTrue(created['ready']);self.assertTrue(created['historical_bootstrap']);self.assertEqual(created['stable_updates'],0)
  reread=readiness([],cards,ordered,intent,created,policy,advance_stability=False);self.assertEqual(reread,created)
  changed=indexed(cards,[signal('a'),signal('b','watched_disliked')]).order(cards[2:]);self.assertFalse(readiness([],cards,changed,intent,created,policy,advance_stability=False)['ready'])
 def test_best_supported_candidate_is_selected_even_if_an_unsupported_candidate_scores_higher(self):
  from app.discovery.adaptive import Policy,readiness
  cards=[card('a'),card('b'),card('c'),card('d',('Comedy',),('school','holiday'))];engine=indexed(cards,[signal('a'),signal('b')]);ordered=engine.order([cards[2],cards[3]])
  unsupported=dict(ordered[1]);unsupported['affinity']={**unsupported['affinity'],'score':99};ordered=[unsupported,ordered[0]]
  policy=Policy(mode='candidate-support-v2',compatibility_version='compatibility-v2');result=readiness([],cards,ordered,DiscoveryIntent(),policy=policy,advance_stability=False,history_bootstrap=True)
  self.assertTrue(result['ready']);self.assertEqual(result['top_ids'],['c'])
 def test_alternative_change_alone_does_not_reset_leader_stability(self):
  from app.discovery.adaptive import Policy,readiness
  cards=[card(k) for k in 'abcde'];engine=indexed(cards,decisions=[signal('a','interested'),signal('b','interested')]);ordered=engine.order(cards[2:]);policy=Policy(mode='candidate-support-v2',compatibility_version='compatibility-v2')
  first=readiness([],cards,ordered,DiscoveryIntent(),policy=policy)
  # New genuine evidence revision; same leader, changed alternatives.
  changed=[dict(c,affinity={**c['affinity'],'compatibility':{**c['affinity']['compatibility'],'evidence_revision':'new-confirmed-evidence'}}) for c in [ordered[0],ordered[2],ordered[1]]]
  second=readiness([],cards,changed,DiscoveryIntent(),first,policy);self.assertEqual(second['stable_updates'],2);self.assertTrue(second['ready'])


class CompatibilityDeterminism(unittest.TestCase):
 def test_duplicate_input_order_cannot_change_index_or_selection(self):
  cards=[card('a'),card('copy',title='TEST a',tags=('courtroom','different')),card('b'),card('c'),card('d')]
  records=[signal('a'),signal('copy'),signal('b')]
  forward=indexed(cards,records);backward=indexed(list(reversed(cards)),list(reversed(records)))
  self.assertEqual(forward.score(cards[3]),backward.score(cards[3]));self.assertEqual(forward.digest,backward.digest)
  self.assertEqual([c['id'] for c in forward.order(cards[3:])],[c['id'] for c in backward.order(list(reversed(cards[3:])))])
