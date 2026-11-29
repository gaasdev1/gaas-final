"""Versioned synthetic evaluation; no DB, provider, person-level utility claim."""
import json,random,argparse
from pathlib import Path
from dataclasses import replace
from test_algorithm_audit import card
from test_candidate_readiness import walk,SUPPORT
from evaluate_candidate_readiness import cases as original_cases

MAIN=replace(SUPPORT,mode='candidate-support-v2')

def heldout_cases():
    rng=random.Random(2811202602);cards=[]
    groups=[['Crime','Mystery'],['Fantasy','Adventure'],['Drama','History'],['Comedy','Romance'],['Documentary','Music'],['Animation','Family']]
    for group,genres in enumerate(groups):
        for i in range(31):
            year=[2001,2014,1983,1994,2023,1968][group]
            cards.append(card(f'V2-{group}-{i}',title=f'OFFLINE ONLY {group} {i}',genres=genres,tags=[f'subject-{group}',f'setting-{group}',f'noise-{rng.randrange(9999)}'],language=['it','es','ko','ja','fr','en'][group],runtime_minutes=[94,119,80,152,99,181][group]+rng.choice([-1,0,1]),release_year=year,release_date=f'{year}-01-01'))
    def records(pos,neg):
        counts={};out=[]
        for kind,items in [('interested',pos),('not_now',neg)]:
            for group in items:
                i=counts.get(group,0);counts[group]=i+1;out.append({'content_id':f'V2-{group}-{i}','decision_kind':kind})
        return out
    return [
      ('v2_concentrated',cards,records([0]*3,[2,3,4,5,2]),True),
      ('v2_two_families',cards,records([0,1]*3,[4,5]),True),
      ('v2_three_families',cards,records([0,2,4]*3,[1,3,5]),True),
      ('v2_only_discards',cards,records([],[0,1,2,3]*2),False),
      ('v2_two_weak_interests',cards,records([0,1],[2,3,4]*2),False),
      ('v2_contradictions',cards,records([0]*3,[0]*3+[1,2]),False),
      ('v2_generic_tags',[dict(c,genres=['Drama'],tags=['movie','story','common']*50) for c in cards],records([0]*3,[1,2,3,4,5]),False),
      ('v2_missing_metadata',[dict(c,language=None,release_year=None,release_date=None,runtime_minutes=None) for c in cards],records([0]*3,[1,2,3,4,5]),False),
      ('v2_popularity_only',[dict(c,popularity=1e12) for c in cards],records([0,1],[2,3,4]*2),False),
      ('v2_few_candidates',cards[:2],records([0,0],[1,2,3,4,5,1]),False),
    ]

def evaluate():
    inputs=[(name,cards,ds,expected,intent,'previously-frozen') for name,cards,ds,labels,wanted,expected,intent in original_cases()]
    inputs += [(name,cards,ds,expected,None,'new-seed-2811202602') for name,cards,ds,expected in heldout_cases()]
    output=[]
    for name,cards,ds,expected,intent,split in inputs:
        old=walk(cards,ds,intent,SUPPORT);new=walk(cards,ds,intent,MAIN)
        assert old['ranked']==new['ranked'],'Ranking changed'
        p=new['progress'];ids=p['supported_proposal_ids']
        shown=[c for c in new['ranked'][:3] if c['id'] in ids] if p['ready'] else []
        assert not p['ready'] or new['ranked'][0]['id'] in ids
        output.append({'case':name,'split':split,'expected':expected,'v1_ready':old['progress']['ready'],'v2_ready':p['ready'],'accepted':p['ready']==expected,'first_ready_v1':old['first_ready'],'first_ready_v2':new['first_ready'],'shown_count':len(shown),'every_shown_supported':all(s['supported'] for s in p['support'] if s['content_id'] in {c['id'] for c in shown})})
    return {'version':'main-support-heldout-20261128-1','human_validation':False,'cases':output,'failures':[r['case'] for r in output if not r['accepted']],'false_ready_controls':sum(r['v2_ready'] and not r['expected'] for r in output)}

if __name__=='__main__':
    parser=argparse.ArgumentParser();parser.add_argument('--output',required=True);args=parser.parse_args();result=evaluate();Path(args.output).write_text(json.dumps(result,indent=2),encoding='utf-8');print(json.dumps({'cases':len(result['cases']),'failures':result['failures'],'false_ready_controls':result['false_ready_controls']}));raise SystemExit(bool(result['failures']))
