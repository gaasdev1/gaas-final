"""Frozen synthetic evaluation split, different metadata/seed from development.

Labels are authored synthetic relevance, never inferred from 'not evaluated'.
No person-level satisfaction claim; never called by the application.
"""
import argparse,json,random,hashlib,math,time
from pathlib import Path
from copy import deepcopy
from collections import Counter
from app.discovery import adaptive
from app.discovery.contracts import DiscoveryIntent,DurablePreferences
from test_algorithm_audit import card
from test_candidate_readiness import walk,SUPPORT

def evaluation_catalog():
    rng=random.Random(28112026);cards=[];labels={}
    families=[['Crime','Thriller'],['Romance','Comedy'],['Adventure','Fantasy'],['History','Drama'],['Animation','Family']]
    for group in range(5):
        for index in range(37):
            key=f'EVAL-{group}-{index}';year=[1988,1994,2004,2013,2022][group]+rng.choice([-1,0,1])
            cards.append(card(key,title=f'ISOLATED EVALUATION {group}-{index}',genres=families[group],
              tags=[f'eval-theme-{group}',f'eval-setting-{group}',f'unseen-detail-{index}'],
              language=['ko','ja','es','en','it'][group],runtime_minutes=[95,118,82,142,103][group]+rng.choice([-2,0,2]),
              release_year=year,release_date=f'{year}-01-01',popularity=rng.randrange(40)))
            labels[key]=group
    return cards,labels

def records(positive,negative=()):
    counts=Counter();result=[]
    for kind,groups in [('interested',positive),('not_now',negative)]:
        for group in groups:
            result.append({'content_id':f'EVAL-{group}-{counts[group]}','decision_kind':kind});counts[group]+=1
    return result

def held_out_metrics(ranked,ds,labels,wanted):
    observed={d['content_id'] for d in ds};items=[c['id'] for c in ranked if c['id'] not in observed][:3]
    # Every label here is explicitly synthetic; unknown real titles would not be negatives.
    relevant={key for key,label in labels.items() if key not in observed and label in wanted}
    hits=[int(key in relevant) for key in items];dcg=sum(hit/math.log2(i+2) for i,hit in enumerate(hits))
    ideal=sum(1/math.log2(i+2) for i in range(min(3,len(relevant))))
    return {'precision_at_3':sum(hits)/3,'recall_at_3':sum(hits)/len(relevant) if relevant else None,
      'ndcg_at_3':dcg/ideal if ideal else None,'taste_coverage_at_3':len({labels[key] for key in items}&wanted)/len(wanted) if wanted else None,
      'top_unobserved_ids':items,'relevance_is_synthetic':True}

def cases():
    base,labels=evaluation_catalog();pair=records([0,3,0,3,0,3],[1,2]);data=[]
    def add(name,ds,wanted,expected,*,cards=None,intent=None):data.append((name,cards if cards is not None else base,ds,labels,wanted,expected,intent))
    add('heldout_concentrated',records([2]*5,[0,1,3,4]),{2},True)
    add('heldout_two_balanced_families',pair,{0,3},True)
    add('heldout_three_families',records([0,1,4]*3,[2,3,2]),{0,1,4},True)
    add('heldout_varied_common_context',pair,{0,3},True,cards=[dict(c,language='it',runtime_minutes=95,release_year=2015,release_date='2015-01-01') for c in base])
    add('negative_only_discards',records([],[0,1,2,3]*2),set(),False)
    add('negative_two_weak_interests',records([0,1],[2,3,4]*2),{0,1},False)
    add('negative_contradictory_signals',records([0]*3,[0]*3+[1,2]),{0},False)
    add('negative_popularity_without_support',records([0,1],[3,4,3,4,3,4]),{0,1},False,cards=[dict(c,popularity=1e12 if labels[c['id']]==2 else 0) for c in base])
    add('negative_many_generic_tags',records([0]*3,[1,2,3,4,1]),{0},False,cards=[dict(c,genres=['Drama'],tags=[f'generic-{i}' for i in range(120)],language='it',runtime_minutes=95,release_year=2000) for c in base])
    add('negative_incomplete_metadata',records([0]*3,[1,2,3,4,1]),{0},False,cards=[dict(c,tags=[],language=None,release_year=None,runtime_minutes=95) for c in base])
    add('negative_nonselective_explicit_fields',records([0,1,2,3]*2),{0,1,2,3},False,intent=DiscoveryIntent(max_minutes=360,min_year=1900))
    add('negative_zero_candidates',pair,{0,3},False,intent=DiscoveryIntent(max_minutes=5))
    add('negative_few_candidates_insufficient_support',records([0,0],[1,2,3]*2),{0},False,cards=base[:2])
    add('positive_refinement_with_compatible_evidence',records([0,1,0,1,0,1],[2,4]),{0,1},True,intent=DiscoveryIntent(max_minutes=125))
    add('negative_repeated_interest_id',[{'content_id':'EVAL-0-0','decision_kind':'interested'}]*12,{0},False)
    add('negative_catalog_loses_metadata',records([0]*3,[1,2,3,4,1]),{0},False,cards=[dict(c,genres=[],tags=[]) for c in base])
    return data

def evaluate():
    results=[];failures=[]
    for name,cards,ds,labels,wanted,expected,intent in cases():
        old=walk(cards,ds,intent,adaptive.Policy(),seed='heldout-28112026')
        start=time.perf_counter();new=walk(cards,ds,intent,SUPPORT,seed='heldout-28112026');elapsed=(time.perf_counter()-start)*1000
        before=[(c['id'],c['affinity']) for c in old['ranked']];after=[(c['id'],c['affinity']) for c in new['ranked']]
        assert before==after,'Readiness must not change ranking'
        progress=new['progress'];passed=progress['ready']==expected
        if not passed:failures.append(name)
        results.append({'case':name,'expected_ready':expected,'accepted':passed,'decisions':len(ds),
          'old_ready':old['progress']['ready'],'new_ready':progress['ready'],'old_first_ready':old['first_ready'],'new_first_ready':new['first_ready'],
          'missing':progress['missing_reasons'],'question_axis':progress['question_axis'],'question':progress['question'],
          'questions_per_sequence':len({(p['question_axis'],p['question']) for p in new['history'] if p['question']}),
          'actual_top3':[c['id'] for c in new['ranked'][:3]],'minimum_external_anchors':min((c['external_positive_titles'] for c in progress['support']),default=0),
          'metrics':held_out_metrics(new['ranked'],ds,labels,wanted),'sequence_compute_ms':round(elapsed,3)})
    # Offline-only sensitivity: marginal minimum and a case with redundant support.
    sensitivity=[]
    for name,groups in [('minimum_support',[0]*3),('redundant_support',[0]*5)]:
        cards,labels=evaluation_catalog();ds=records(groups,[1,2,3,4,1]);base=walk(cards,ds,seed='sensitivity-fixed')
        rows=[]
        for index in range(len(ds)):
            case=walk(cards,ds[:index]+ds[index+1:],seed='sensitivity-fixed')
            rows.append({'removed_kind':ds[index]['decision_kind'],'ready':case['progress']['ready'],
                         'support_survives':all(c['supported'] for c in case['progress']['support'])})
        raw=adaptive.rank(base['eligible'],DurablePreferences(),{},DiscoveryIntent(),ds,'sensitivity-fixed',base['features'])
        rejected={d['content_id'] for d in ds if d['decision_kind']=='not_now'};perturbed=deepcopy([c for c in raw if c['id'] not in rejected]);rng=random.Random(923)
        for c in perturbed:
            for part in c['affinity']['contributions']:part['value']=round(part['value']*rng.uniform(.95,1.05),4)
            c['affinity']['score']=sum(p['value'] for p in c['affinity']['contributions'])
        perturbed=adaptive.diverse_final(sorted(perturbed,key=lambda c:(-c['affinity']['score'],c['id'])))
        changed=adaptive.readiness(ds,base['eligible'],perturbed,DiscoveryIntent(),base['progress'],SUPPORT,base['features'],advance_stability=False)
        sensitivity.append({'case':name,'leave_one_out':rows,'perturbed_support':all(c['supported'] for c in changed['support']),
          'top3_jaccard':len(set(base['progress']['top_ids'])&set(changed['top_ids']))/max(1,len(set(base['progress']['top_ids'])|set(changed['top_ids'])))})
    return {'version':'heldout-28112026-v1','cases':results,'mandatory_failures':failures,'sensitivity':sensitivity,
            'false_ready_negative_controls':sum(r['new_ready'] and not r['expected_ready'] for r in results),'human_validation':False}

if __name__=='__main__':
    parser=argparse.ArgumentParser();parser.add_argument('--output',required=True);args=parser.parse_args();data=evaluate()
    Path(args.output).write_text(json.dumps(data,indent=2),encoding='utf-8')
    print(json.dumps({'cases':len(data['cases']),'failures':data['mandatory_failures'],'false_ready_negative_controls':data['false_ready_negative_controls']}))
    raise SystemExit(bool(data['mandatory_failures']))
