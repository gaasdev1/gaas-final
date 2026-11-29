"""Equivalent actual HTTP routes, guarded disposable DB and deterministic IDs."""
import asyncio,json,argparse,os,statistics,math
from pathlib import Path
from unittest.mock import patch
from contextlib import ExitStack
from benchmark_readiness_path import run,key
from app.discovery.adaptive import Policy
import reference_closure_guided as old

async def main():
    parser=argparse.ArgumentParser();parser.add_argument('--strategy',choices=['before','after'],required=True);parser.add_argument('--output',required=True);args=parser.parse_args();assert os.getenv('GAAS_TEST_POSTGRES')=='1'
    with ExitStack() as stack:
        stack.enter_context(patch('app.discovery.store.uuid4',return_value=key('seed')))
        stack.enter_context(patch.object(old,'current_policy',return_value=Policy(mode='candidate-support-v1')))
        # Original start uses its own module global uuid4: the same sequence as
        # the fixed values passed around current guided.start by the harness.
        if args.strategy=='before':
            sequence=iter([key('session')]+[key('refinement:'+str(i)) for i in range(8)])
            stack.enter_context(patch.object(old,'uuid4',side_effect=lambda:next(sequence)))
            stack.enter_context(patch('app.discovery.guided.start',old.start));stack.enter_context(patch('app.discovery.guided.attach',old.attach))
        result=await run(200,15,'candidate-support-v1',journeys=True)
    summaries={}
    for name,rows in [('swipes',result['samples']),('session',[r for r in result['journey_samples'] if r['route']=='session']),('feed',[r for r in result['journey_samples'] if r['route']=='feed'])]:
        warm=rows[1:];values=sorted(r['elapsed_ms'] for r in warm)
        summaries[name]={'cold_ms':rows[0]['elapsed_ms'],'warm_n':len(warm),'median_ms':statistics.median(values),'p95_ms':values[math.ceil(.95*len(values))-1],'query_counts':[r['query_count'] for r in rows]}
    result.update(strategy=args.strategy,summary=summaries)
    Path(args.output).write_text(json.dumps(result,indent=2),encoding='utf-8');print(json.dumps({'strategy':args.strategy,'summary':summaries,'decision_digest':result['response_digest'],'journey_digest':result['journey_digest']}),flush=True)
if __name__=='__main__':asyncio.run(main())
