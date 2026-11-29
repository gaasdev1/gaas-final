"""Frozen authored comparison, not a measured probability of human preference."""
from pathlib import Path
import json
from app.discovery.compatibility import CompatibilityIndex,WEIGHT_VARIANTS
from app.discovery.contracts import DiscoveryIntent,DurablePreferences
from app.discovery.ranking import hard_match
from test_compatibility_beta import card,signal
from reference_compatibility_experiment import CompatibilityIndex as Experiment

# Labels are authored product expectations, not computed from the scoring formula.
def cases():
 return [
  ('dev_declared_and_judged',False,[card('a'),card('b'),card('good'),card('other',('Action',),('car','race'))],[signal('a'),signal('b')],[],DiscoveryIntent(),DurablePreferences(favorite_genres=['Drama']),['good','other'],{'good'},True),
  ('dev_request_over_history',False,[card('a',('Thriller',),('chase','crime')),card('b',('Thriller',),('chase','crime')),card('wanted',('Comedy',),('school','holiday')),card('old',('Thriller',),('chase','crime'))],[signal('a'),signal('b')],[],DiscoveryIntent(genres=['Comedy']),DurablePreferences(favorite_genres=['Thriller']),['wanted','old'],{'wanted'},False),
  ('dev_conflicting_judgments',False,[card('a'),card('b'),card('conflict'),card('neutral',('Comedy',),('school','holiday'))],[signal('a','watched_disliked'),signal('b','watched_disliked')],[],DiscoveryIntent(),DurablePreferences(favorite_genres=['Drama']),['conflict','neutral'],{'neutral'},False),
  ('dev_weak_only',False,[card('a'),card('b'),card('target')],[signal('a',None,True),signal('b',None,True)],[],DiscoveryIntent(),DurablePreferences(),['target'],{'target'},False),
  ('dev_discard_only',False,[card('a'),card('b'),card('target')],[],[signal('a','not_now'),signal('b','not_now')],DiscoveryIntent(),DurablePreferences(),['target'],{'target'},False),
  ('dev_outside_duration',False,[card('a',minutes=180),card('b',minutes=200),card('target')],[signal('a'),signal('b')],[],DiscoveryIntent(max_minutes=100),DurablePreferences(),['target'],{'target'},True),
  ('held_music_context_differs',True,[card('a',('Music',),('piano','opera'),year=1950,language='de'),card('b',('Music',),('piano','opera'),year=2020,language='ja'),card('new',('Music',),('piano','opera'))],[signal('a'),signal('b')],[],DiscoveryIntent(),DurablePreferences(),['new'],{'new'},True),
  ('held_missing_metadata',True,[card('a',(),()),card('b',(),()),card('new',(),())],[signal('a'),signal('b')],[],DiscoveryIntent(),DurablePreferences(),['new'],{'new'},False),
  ('held_duplicate_titles',True,[card('a'),card('copy',title='TEST a'),card('target')],[signal('a'),signal('copy')],[],DiscoveryIntent(),DurablePreferences(),['target'],{'target'},False),
  ('held_contrary_evidence',True,[card(k,('Western',),('ranch','sheriff')) for k in 'abcd'],[signal('a'),signal('b'),signal('c','watched_disliked')],[],DiscoveryIntent(),DurablePreferences(),['d'],{'d'},False),
  ('held_novel_wins',True,[card(k,('Animation',),('orbit','robot')) for k in ['a','b','new']],[],[signal('a','interested'),signal('b','interested')],DiscoveryIntent(),DurablePreferences(),['a','b','new'],{'new'},True),
  ('held_history_independent_of_catalog_filter',True,[card('a',('Comedy',),('smalltown','mayor')),card('b',('Comedy',),('smalltown','mayor')),card('new',('Comedy',),('smalltown','mayor'))],[signal('a'),signal('b')],[],DiscoveryIntent(genres=['Comedy']),DurablePreferences(),['new'],{'new'},True),
 ]

def evaluate():
 output=[]
 for name,held,cards,signals,ds,intent,prefs,ids,winners,supported in cases():
  eligible=[c for c in cards if c['id'] in ids and hard_match(c,intent,'IT',14)]
  for variant,weights in WEIGHT_VARIANTS.items():
   engine=CompatibilityIndex(cards,prefs,intent,signals,ds,weights=weights);ranked=engine.order(eligible);first=ranked[0] if ranked else None
   any_support=any(c['affinity']['support']['supported'] for c in ranked)
   output.append({'case':name,'held_out':held,'variant':variant,'correct_order':bool(first and first['id'] in winners),'correct_support':any_support==supported,'supported':any_support,'expected_supported':supported})
 return {'scope':'authored synthetic product controls; not human satisfaction, not pilot','cases_per_variant':12,'held_out_cases':6,'selected_variant':'B','rows':output,'failures':[r for r in output if not r['correct_order'] or not r['correct_support']]}
if __name__=='__main__':
 result=evaluate();print(json.dumps(result,indent=2));raise SystemExit(bool(result['failures']))
