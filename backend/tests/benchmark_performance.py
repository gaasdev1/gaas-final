"""Complete writes ONLY in the guarded disposable local PostgreSQL fixture."""
import asyncio,sys,json,time,importlib.util,statistics,itertools,argparse,os
from pathlib import Path
from contextlib import ExitStack
from unittest.mock import patch
from uuid import UUID
ROOT=Path(__file__).resolve().parents[2]
parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('--label',required=True)
parser.add_argument('--baseline-dir',type=Path)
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
async def run(label):
 with ExitStack() as patches:
  counter=itertools.count(1);patches.enter_context(patch.object(test_guided,'uuid4',side_effect=lambda:UUID(int=next(counter))))
  patches.enter_context(patch.object(guided,'uuid4',return_value=UUID(int=99)))
  if args.baseline_dir:
   from app.discovery import store,ranking,catalog
   old={}
   for name in ['catalog','ranking','store','guided','decisions']:
    spec=importlib.util.spec_from_file_location('performance_baseline_'+name,args.baseline_dir/(name+'.py'));m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m);old[name]=m
   old['store'].catalog_cards=old['catalog'].catalog_cards;old['store'].order_candidates=old['ranking'].order_candidates
   for module,names in [(store,['candidate_order','page']),(guided,['validate_decision','ranked_candidates','select_final'])]:
    source=old[module.__name__.rsplit('.',1)[-1]]
    for name in names:patches.enter_context(patch.object(module,name,getattr(source,name)))
  decide=old['decisions'].save_decision if args.baseline_dir else save_decision
  fixture=test_guided.GuidedTests('test_ordinary_decision_batches_checks_and_preserves_receipt_replay');await fixture.asyncSetUp()
  try:
   db=fixture.db
   db.add_all([Content(id=UUID(int=1000+i),type='movie',source='fixture',external_id='bulk'+str(i),title='TEST ONLY BULK '+str(i),description='TEST ONLY DESCRIPTION '*50,cover_url='https://example.com/test.jpg',is_adult=False,release_date=date(2020,1,1)) for i in range(900)])
   await db.flush()
   for key,name in [(901,'Drama'),(902,'Comedy')]:await db.execute(text('INSERT INTO genres(id,name) VALUES(:id,:name)'),{'id':UUID(int=key),'name':name})
   for key,name in [(903,'journey'),(904,'other')]:await db.execute(text('INSERT INTO tags(id,name) VALUES(:id,:name)'),{'id':UUID(int=key),'name':name})
   await db.execute(text('INSERT INTO content_genres(content_id,genre_id) SELECT id,CASE WHEN source=\'fixture\' THEN CAST(:other AS uuid) ELSE CAST(:liked AS uuid) END FROM content'),{'liked':UUID(int=901),'other':UUID(int=902)})
   await db.execute(text('INSERT INTO content_tags(content_id,tag_id) SELECT id,CASE WHEN source=\'fixture\' THEN CAST(:other AS uuid) ELSE CAST(:liked AS uuid) END FROM content'),{'liked':UUID(int=903),'other':UUID(int=904)})
   await db.execute(text("UPDATE content SET updated_at='2020-01-01T00:00:00Z'"))
   await db.commit()
   statements=[];capture=lambda conn,cursor,sql,*rest:statements.append(sql)
   event.listen(fixture.engine.sync_engine,'before_cursor_execute',capture)
   samples=[];contract=[]
   for i in range(10):
    statements.clear();record={};token=timings.set(record);start=time.perf_counter()
    try:r=await decide(db,fixture.user,fixture.cards[i],'interested' if i<3 else 'not_now',UUID(int=400+i),0,fixture.sid)
    finally:timings.reset(token)
    record.update(total_ms=(time.perf_counter()-start)*1000,queries=len(statements));samples.append(record)
    session=r['guided_session'];progress=session['readiness']
    contract.append({'count':session['decision_count'],'status':session['status'],'progress':{k:v for k,v in progress.items() if k!='question'},'final':[(c['id'],c['affinity']) for c in session['final_items']]})
   replay=await decide(db,fixture.user,fixture.cards[0],'interested',UUID(int=400),0,fixture.sid)
   assert replay['duplicate'] is True
   counts={table:await db.scalar(text('SELECT count(*) FROM '+table)) for table in ['swipes','discovery_session_decisions','decision_receipts']}
   assert all(v==10 for v in counts.values())
   from app.discovery import store
   from app.discovery.contracts import DiscoveryIntent
   extra={}
   for name,action in [('search',lambda:store.candidate_order(db,fixture.user,DiscoveryIntent(),UUID(int=99),[])),('feed',lambda:store.page(db,fixture.user,fixture.state['feed_revision'],limit=2,row={**fixture.state,'candidate_ids':fixture.cards[3:10]+fixture.cards[10:]}))]:
    values=[];answer=None
    for _ in range(5):
     statements.clear();start=time.perf_counter();answer=await action();values.append({'total_ms':(time.perf_counter()-start)*1000,'queries':len(statements)})
    extra[name]={'samples':values,'contract':answer}
   from app.discovery.catalog import catalog_query
   plans={};payload={}
   for name,light in [('public',False),('projection',True)]:
    sql,params=catalog_query(intent=DiscoveryIntent(),ranking=light)
    plans[name]=(await db.execute(text('EXPLAIN (ANALYZE,BUFFERS,FORMAT JSON) '+sql),params)).scalar_one()
    rows=(await db.execute(text(sql),params)).mappings().all();payload[name]={'rows':len(rows),'json_bytes':len(json.dumps([dict(r) for r in rows],default=str).encode())}
   extra['plans']=plans;extra['query_payload']=payload
   event.remove(fixture.engine.sync_engine,'before_cursor_execute',capture)
   return {'extra':extra,'samples':samples,'contract':contract,'counts':counts,'replay_duplicate':replay['duplicate']}
  finally:await fixture.asyncTearDown()
async def main():
 result=await run(args.label)
 args.output.write_text(json.dumps(result,indent=2))
 print(json.dumps({'label':args.label,'decision_ms':[round(s['total_ms'],2) for s in result['samples']],'queries':[s['queries'] for s in result['samples']],'other':{k:v['samples'] for k,v in result['extra'].items() if 'samples' in v}},indent=2))
asyncio.run(main())

