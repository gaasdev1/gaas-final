"""Actual POST /swipes in the guarded disposable DB; never uses shared DB/Auth.

Run: PYTHONPATH=backend;backend/tests python ... --output FILE [--rtt-ms 15]
Optional RTT is a labelled simulation, never a remote performance claim.
"""
import argparse,asyncio,json,hashlib,statistics,time,os
from pathlib import Path
from uuid import uuid5,NAMESPACE_URL,UUID
from datetime import date
from unittest.mock import patch,AsyncMock
import httpx
from sqlalchemy import text,event
from sqlalchemy.ext.asyncio import async_sessionmaker
from app.main import app
from app.db import get_db,MeasuredSession
from app.discovery import guided,store,adaptive
from app.discovery.timing import timings
from app.models.entities import Profile,Content
from discovery_database import fresh_database

key=lambda value:uuid5(NAMESPACE_URL,'GAAS_ISOLATED_BENCHMARK:'+str(value))
def normalized(value):
 if isinstance(value,dict):return {k:normalized(v) for k,v in value.items() if k not in {'updated_at','created_at','validated_at','catalog_updated_at'}}
 if isinstance(value,list):return [normalized(v) for v in value]
 return value

async def run(size,rtt_ms,mode,journeys=False):
 engine,_=await fresh_database()
 assert engine.url.host=='127.0.0.1' and engine.url.port==55432 and engine.url.database=='gaas_sprint2'
 factory=async_sessionmaker(engine,class_=MeasuredSession,expire_on_commit=False)
 user=key('owner');ids=[key(i) for i in range(size)]
 async with factory() as db:
  raw=await db.connection();driver=(await raw.get_raw_connection()).driver_connection
  await driver.execute("DO $$ BEGIN IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='anon') THEN CREATE ROLE anon; END IF; END $$")
  await db.commit()
  async with engine.connect() as connection:
   raw=await connection.get_raw_connection()
   await raw.driver_connection.execute((Path(__file__).resolve().parents[1]/'supabase/migrations/20261117153906_guided_discovery.sql').read_text())
  db.add(Profile(id=user,username='TEST_ONLY_BENCHMARK',onboarding_completed=True))
  db.add_all([Content(id=identifier,type='movie',source='TEST_ONLY',external_id=str(i),title=f'TEST ONLY {i}',cover_url='https://example.com/test.jpg',is_adult=False,release_date=date(2000 if i%4==0 else 2010,1,1),original_language='it' if i%4==0 else 'en') for i,identifier in enumerate(ids)])
  await db.commit()
  await db.execute(text('INSERT INTO movie_details(content_id,runtime_minutes) SELECT id,CASE WHEN original_language=\'it\' THEN 90 ELSE 150 END FROM content'))
  await db.execute(text("INSERT INTO genres(id,name) VALUES(:a,'Drama'),(:b,'Comedy')"),{'a':key('drama'),'b':key('comedy')})
  await db.execute(text('INSERT INTO content_genres(content_id,genre_id) SELECT id,CASE WHEN original_language=\'it\' THEN CAST(:a AS uuid) ELSE CAST(:b AS uuid) END FROM content'),{'a':key('drama'),'b':key('comedy')})
  await db.commit();state=await store.state(db,user)
  with patch('app.discovery.guided.uuid4',return_value=key('session')):
   session=await guided.start(db,user,state['feed_revision'])
  allowed=set(map(str,(await guided.read(db,user,UUID(session['id'])))['candidate_ids']))
  positives=[identifier for i,identifier in enumerate(ids) if i%4==0 and str(identifier) in allowed][:3]
  negatives=[identifier for i,identifier in enumerate(ids) if i%4!=0 and str(identifier) in allowed][:9]
  assert len(positives)==3 and len(negatives)==9
  selected=[(identifier,'right') for identifier in positives]+[(identifier,'left') for identifier in negatives]
  await db.commit()
  pg=await db.scalar(text('SHOW server_version'));await db.commit()
 await engine.dispose()
 # Profile/session caches and current actor are fresh for every HTTP request.
 async def dependency():
  async with factory() as db:yield db
 app.dependency_overrides[get_db]=dependency
 def before(conn,cursor,statement,parameters,context,many):
  context._bench_start=time.perf_counter()
  if rtt_ms:time.sleep(rtt_ms/1000)
  trace=timings.get()
  if trace is not None:trace['query_count']=trace.get('query_count',0)+1
 def after(conn,cursor,statement,parameters,context,many):
  trace=timings.get()
  if trace is not None:trace['db']=trace.get('db',0)+(time.perf_counter()-context._bench_start)*1000
 event.listen(engine.sync_engine,'before_cursor_execute',before);event.listen(engine.sync_engine,'after_cursor_execute',after)
 captured={}
 def capture(conn,cursor,statement,parameters,context,many):
  if statement.startswith('WITH session_catalog AS') and 'checks' not in captured:captured['checks']=(statement,parameters)
 event.listen(engine.sync_engine,'before_cursor_execute',capture)
 options={'mode':mode} if 'mode' in adaptive.Policy.__dataclass_fields__ else {}
 policy=adaptive.Policy(**options);samples=[];responses=[];journey_samples=[];journey_responses=[]
 try:
  with patch('app.api.deps.get_auth_user',AsyncMock(return_value={'id':str(user)})),patch('app.discovery.guided.current_policy',return_value=policy):
   async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app),base_url='http://test-only') as client:
    for index,(identifier,direction) in enumerate(selected):
     request=key('request:'+str(index));payload={'content_id':str(identifier),'swipe_type':direction,'request_id':str(request),'expected_version':0,'session_id':session['id']}
     start=time.perf_counter();response=await client.post('/swipes',json=payload,headers={'Authorization':'Bearer TEST_ONLY','X-GAAS-Operation-ID':str(request),'X-GAAS-Build':'isolated-readiness-benchmark'})
     elapsed=(time.perf_counter()-start)*1000
     assert response.status_code==200,response.text
     data=response.json();responses.append(normalized(data))
     phases={name:float(value) for name,value in __import__('re').findall(r'([a-z_]+);dur=([\d.]+)',response.headers.get('server-timing',''))}
     samples.append({'index':index,'phase':'cold' if index==0 else 'warm','elapsed_ms':round(elapsed,3),'query_count':int(response.headers.get('x-gaas-query-count','0')),'phases':phases,'ready':data['guided_session']['readiness']['ready']})
    # Receipt replay must not create another effect or advance evidence/stability.
    replay=await client.post('/swipes',json=payload,headers={'Authorization':'Bearer TEST_ONLY'})
    assert replay.status_code==200 and replay.json()['duplicate'] is True
    if journeys:
     from app.discovery.contracts import DiscoveryIntent
     for index in range(8):
      async with factory() as db:
       prior=await store.state(db,user);updated=await store.update(db,user,prior,{**prior['intent'],'max_minutes':350-index*10},prior['conversation']);await db.commit()
      for route in ['session','feed']:
       started=time.perf_counter()
       with patch('app.discovery.guided.uuid4',return_value=key('refinement:'+str(index))):
        response=await client.post('/sessions',json={'category':'movie','feed_revision':updated['feed_revision']},headers={'Authorization':'Bearer TEST_ONLY'}) if route=='session' else await client.get('/discovery/feed',params={'revision':updated['feed_revision']},headers={'Authorization':'Bearer TEST_ONLY'})
       assert response.status_code==200,response.text
       if route=='session':assert response.json()['decision_count']==12 and response.json()['readiness']['stable_updates']==0
       journey_samples.append({'route':route,'index':index,'elapsed_ms':round((time.perf_counter()-started)*1000,3),'query_count':int(response.headers.get('x-gaas-query-count','0')),'phases':{k:float(v) for k,v in __import__('re').findall(r'([a-z_]+);dur=([\d.]+)',response.headers.get('server-timing',''))}})
       journey_responses.append(normalized(response.json()))
  async with factory() as db:
   receipt_count=await db.scalar(text('SELECT count(*) FROM decision_receipts WHERE user_id=:u'),{'u':user})
   evidence_count=await db.scalar(text('SELECT count(*) FROM discovery_session_decisions WHERE user_id=:u'),{'u':user})
   assert receipt_count==len(selected) and evidence_count==len(selected)*(9 if journeys else 1)
  plans={}
  async with engine.connect() as connection:
   for name,(sql,params) in list(captured.items()):
    plans[name]=(await connection.exec_driver_sql('EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) '+sql,params)).scalar()
 finally:
  app.dependency_overrides.pop(get_db,None);await engine.dispose()
 warm=[row['elapsed_ms'] for row in samples if row['phase']=='warm']
 return {'size':size,'policy':mode,'simulated_rtt_ms':rtt_ms,'postgres':pg,'cold_ms':samples[0]['elapsed_ms'],'warm_median_ms':statistics.median(warm),'samples':samples,'response_digest':hashlib.sha256(json.dumps(responses,sort_keys=True).encode()).hexdigest(),'normalized_responses':responses,'receipts':receipt_count,'evidence':evidence_count,'isolated_explain':plans,'journey_samples':journey_samples,'journey_digest':hashlib.sha256(json.dumps(journey_responses,sort_keys=True).encode()).hexdigest()}

async def main():
 parser=argparse.ArgumentParser();parser.add_argument('--output',required=True);parser.add_argument('--sizes',default='200,2000,10000');parser.add_argument('--rtt-ms',type=float,default=0);parser.add_argument('--policy',default='dimensions-v2');args=parser.parse_args()
 assert os.getenv('GAAS_TEST_POSTGRES')=='1','Explicit isolated DB opt-in required'
 data=[]
 for size in map(int,args.sizes.split(',')):
  row=await run(size,args.rtt_ms,args.policy);data.append(row);print(json.dumps({k:row[k] for k in ['size','policy','cold_ms','warm_median_ms','receipts','evidence']}),flush=True)
 Path(args.output).write_text(json.dumps(data,indent=2),encoding='utf-8')
if __name__=='__main__':asyncio.run(main())
