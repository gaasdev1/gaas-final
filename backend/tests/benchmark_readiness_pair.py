"""Paired actual-route benchmark; same legacy policy, guarded local DB only."""
import asyncio,json,argparse,os
from pathlib import Path
from unittest.mock import patch
from benchmark_readiness_path import run
from reference_decisions_pre_support import save_decision as before
from app.discovery.decisions import save_decision as after

async def main():
    parser=argparse.ArgumentParser();parser.add_argument('--output',required=True);args=parser.parse_args()
    assert os.getenv('GAAS_TEST_POSTGRES')=='1'
    data=[]
    for label,implementation in [('before',before),('after',after)]:
        with patch('app.api.routes.swipes.save_decision',implementation):
            result=await run(10000,15,'dimensions-v2')
        result['strategy']=label;data.append(result)
        print(json.dumps({k:result[k] for k in ['strategy','size','warm_median_ms','response_digest']}),flush=True)
    assert data[0]['response_digest']==data[1]['response_digest'],'Response equivalence failed'
    Path(args.output).write_text(json.dumps(data,indent=2),encoding='utf-8')
if __name__=='__main__':asyncio.run(main())
