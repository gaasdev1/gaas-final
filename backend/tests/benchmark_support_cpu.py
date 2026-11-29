"""Repeatable pure CPU benchmark; synthetic catalog, no DB/Auth/model calls."""
import argparse,json,statistics,time
from pathlib import Path
from app.discovery import adaptive
from app.discovery.contracts import DiscoveryIntent
from test_varied_evidence import catalog,decisions
from test_candidate_readiness import walk,SUPPORT
from reference_support_v1 import support_for_candidates as reference
from app.discovery.candidate_support import support_for_candidates

def main():
    parser=argparse.ArgumentParser();parser.add_argument('--output',required=True);args=parser.parse_args();results=[]
    for size in [200,2000,10000]:
        base=catalog();cards=[dict(base[i%len(base)],id=f'CPU-{i}',title=f'TEST CPU {i}') for i in range(size)]
        ds=[{'content_id':f'CPU-{i}','decision_kind':'interested' if i<3 else 'not_now'} for i in range(8)]
        case=walk(cards,ds);features=case['features'];ranked=case['ranked'];eligible=case['eligible']
        assert support_for_candidates(ds,eligible,ranked,features)==reference(ds,eligible,ranked,features)
        row={'size':size,'repetitions':25,'isolated_cpu_only':True}
        for name,fn in [('reference_support',lambda:reference(ds,eligible,ranked,features)),('optimized_support',lambda:support_for_candidates(ds,eligible,ranked,features)),('legacy_policy',lambda:adaptive.readiness(ds,eligible,ranked,DiscoveryIntent(),None,adaptive.Policy(),features)),('candidate_policy',lambda:adaptive.readiness(ds,eligible,ranked,DiscoveryIntent(),None,SUPPORT,features))]:
            fn();samples=[]
            for _ in range(25):
                start=time.perf_counter();fn();samples.append((time.perf_counter()-start)*1000)
            row[name]={'median_ms':round(statistics.median(samples),3),'p95_ms':round(sorted(samples)[23],3),'samples_ms':[round(v,3) for v in samples]}
        results.append(row);print(json.dumps(row),flush=True)
    Path(args.output).write_text(json.dumps(results,indent=2),encoding='utf-8')
if __name__=='__main__':main()
