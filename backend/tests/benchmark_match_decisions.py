"""Complete writes ONLY in the guarded disposable local PostgreSQL fixture."""
import asyncio,sys,json,time,importlib.util,statistics,itertools,argparse,os
from pathlib import Path
from contextlib import ExitStack
from unittest.mock import patch
from uuid import UUID
ROOT=Path(__file__).resolve().parents[2]
parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('--baseline-dir',required=True,type=Path)
parser.add_argument('--output',required=True,type=Path)
args=parser.parse_args()
if os.getenv('GAAS_TEST_POSTGRES')!='1':raise SystemExit('Set GAAS_TEST_POSTGRES=1 for the disposable local fixture only')
sys.path[:0]=[str(ROOT/'backend'),str(ROOT/'backend/tests')]
import test_guided
from sqlalchemy import text,event
from app.discovery import guided,adaptive
from app.discovery.decisions import save_decision
from app.discovery.timing import timings
from app.models.entities import Content
from datetime import date
def baseline(name):
 spec=importlib.util.spec_from_file_location('baseline_'+name,args.baseline_dir.resolve()/(name+'.py'));m=importlib.util.module_from_spec(spec);sys.modules[spec.name]=m;spec.loader.exec_module(m);return m
old_catalog=baseline('catalog');old_guided=baseline('guided');old_adaptive=baseline('adaptive')
old_guided.catalog_cards=old_catalog.catalog_cards
async def run(label):
 with ExitStack() as patches:
  counter=itertools.count(1);patches.enter_context(patch.object(test_guided,'uuid4',side_effect=lambda:UUID(int=next(counter))))
  patches.enter_context(patch.object(guided,'uuid4',return_value=UUID(int=99)));old_guided.uuid4=lambda:UUID(int=99)
  if label=='before':
   for name in ['attach','public','validate_decision']:patches.enter_context(patch.object(guided,name,getattr(old_guided,name)))
   for name in ['rank','readiness']:patches.enter_context(patch.object(adaptive,name,getattr(old_adaptive,name)))
  fixture=test_guided.GuidedTests('test_ordinary_decision_batches_checks_and_preserves_receipt_replay');await fixture.asyncSetUp()
  try:
   db=fixture.db
   db.add_all([Content(id=UUID(int=1000+i),type='movie',source='fixture',external_id='bulk'+str(i),title='TEST ONLY BULK '+str(i),description='TEST ONLY DESCRIPTION '*50,cover_url='https://example.com/test.jpg',is_adult=False,release_date=date(2020,1,1)) for i in range(900)])
   await db.flush()
   for key,name in [(901,'Drama'),(902,'Comedy')]:await db.execute(text('INSERT INTO genres(id,name) VALUES(:id,:name)'),{'id':UUID(int=key),'name':name})
   for key,name in [(903,'journey'),(904,'other')]:await db.execute(text('INSERT INTO tags(id,name) VALUES(:id,:name)'),{'id':UUID(int=key),'name':name})
   await db.execute(text('INSERT INTO content_genres(content_id,genre_id) SELECT id,CASE WHEN source=\'fixture\' THEN CAST(:other AS uuid) ELSE CAST(:liked AS uuid) END FROM content'),{'liked':UUID(int=901),'other':UUID(int=902)})
   await db.execute(text('INSERT INTO content_tags(content_id,tag_id) SELECT id,CASE WHEN source=\'fixture\' THEN CAST(:other AS uuid) ELSE CAST(:liked AS uuid) END FROM content'),{'liked':UUID(int=903),'other':UUID(int=904)})
   await db.commit()
   statements=[];capture=lambda conn,cursor,sql,*rest:statements.append(sql)
   event.listen(fixture.engine.sync_engine,'before_cursor_execute',capture)
   samples=[];contract=[]
   for i in range(10):
    statements.clear();record={};token=timings.set(record);start=time.perf_counter()
    try:r=await save_decision(db,fixture.user,fixture.cards[i],'interested' if i<3 else 'not_now',UUID(int=400+i),0,fixture.sid)
    finally:timings.reset(token)
    record.update(total_ms=(time.perf_counter()-start)*1000,queries=len(statements));samples.append(record)
    session=r['guided_session'];progress=session['readiness']
    contract.append({'count':session['decision_count'],'status':session['status'],'progress':{k:v for k,v in progress.items() if k!='question'},'final':[(c['id'],c['affinity']) for c in session['final_items']]})
   replay=await save_decision(db,fixture.user,fixture.cards[0],'interested',UUID(int=400),0,fixture.sid)
   assert replay['duplicate'] is True
   counts={table:await db.scalar(text('SELECT count(*) FROM '+table)) for table in ['swipes','discovery_session_decisions','decision_receipts']}
   assert all(v==10 for v in counts.values())
   event.remove(fixture.engine.sync_engine,'before_cursor_execute',capture)
   return {'samples':samples,'contract':contract,'counts':counts,'replay_duplicate':replay['duplicate']}
  finally:await fixture.asyncTearDown()
async def main():
 before=await run('before');after=await run('after');assert before['contract']==after['contract'],'Decision or READY contract changed'
 output={'isolated_postgres_only':True,'catalog_size':920,'interactions_per_case':10,'same_contract':True,'before':before,'after':after}
 args.output.write_text(json.dumps(output,indent=2));print(json.dumps({label:{'median_ms':round(statistics.median(s['total_ms'] for s in value['samples']),2),'total_ms':round(sum(s['total_ms'] for s in value['samples']),2),'queries':[s['queries'] for s in value['samples']],'ready_at':[c['count'] for c in value['contract'] if c['status']=='READY'],'rows':value['counts']} for label,value in [('before',before),('after',after)]},indent=2))
asyncio.run(main())
