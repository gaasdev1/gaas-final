"""Isolated beta collector/admin. Python standard library; no app DB imports."""
from contextlib import contextmanager
import argparse
import base64
import hmac
import json
import math
import os
from pathlib import Path
import re
import sqlite3
import threading
import time
from datetime import datetime, timezone, timedelta
from http.server import HTTPServer, BaseHTTPRequestHandler
from socketserver import ThreadingMixIn
from urllib.parse import urlparse, parse_qs
from uuid import UUID, uuid4

TYPES = {'search_started','search_observed','card_viewed','action_confirmed','message_sent','message_completed','message_failed','match_presented','proposal_chosen','proposal_rejected','viewing_declared','rating_declared','operation_finished','operation_failed','request_uncertain','search_closed','search_progress'}
ENUMS = {'network','server','rejected','unknown','inactive','explicit','like','dislike','not_now','superlike','watched_liked','watched_disliked','seen','chat','decision','choice','request','liked','disliked','pending','failed','ready','no_candidates','insufficient_decisions','insufficient_interests','insufficient_candidate_support','unsupported_leader','unstable_result'}
FIELDS = {'duration_ms','status','count','reason','decision_kind','operation','rating'}
LIMIT = 20000
MAX_ROWS = 100000
UTC = timezone.utc

def utcnow(): return datetime.now(UTC).isoformat()
def uuid(value):
    if not isinstance(value, str): raise ValueError('uuid')
    return str(UUID(value))
def label(value):
    if not isinstance(value,str) or not re.fullmatch(r'[a-zA-Z0-9._-]{1,64}', value): raise ValueError('label')
    return value

def validate(raw):
    if not isinstance(raw,dict) or len(json.dumps(raw)) > 4096: raise ValueError('size')
    if raw.get('schema_version') != 1 or raw.get('event_type') not in TYPES: raise ValueError('version/type')
    stamp = datetime.fromisoformat(raw['timestamp'].replace('Z','+00:00'))
    if stamp.tzinfo is None or abs((stamp-datetime.now(UTC)).total_seconds()) > 31*86400: raise ValueError('timestamp')
    props = raw.get('properties',{})
    if not isinstance(props,dict): raise ValueError('properties')
    safe = {}
    for key,value in props.items():
        if key not in FIELDS: continue  # Unknown fields are discarded, never persisted.
        if key in {'duration_ms','status','count'}:
            if isinstance(value,bool) or not isinstance(value,(int,float)) or not math.isfinite(value) or not 0<=value<=86400000: raise ValueError('number')
        elif value not in ENUMS: raise ValueError('enum')
        safe[key] = value
    if raw.get('platform') not in {'web','ios','android','unknown'}: raise ValueError('platform')
    if raw.get('source') not in {'client_observed','response_confirmed'}: raise ValueError('source')
    event = {key:uuid(raw[key]) for key in ('event_id','user_pseudo','session_id')}
    if raw.get('search_id') is not None: event['search_id']=uuid(raw['search_id'])
    event.update(event_type=raw['event_type'],schema_version=1,timestamp=stamp.astimezone(UTC).isoformat(),build_version=label(raw['build_version']),algorithm_version=label(raw['algorithm_version']),platform=raw['platform'],source=raw['source'],properties=safe)
    return event

@contextmanager
def connect(path, readonly=False):
    db=sqlite3.connect(Path(path).resolve().as_uri()+'?mode=ro',uri=True,timeout=.2) if readonly else sqlite3.connect(path,timeout=.2)
    db.row_factory=sqlite3.Row
    db.execute('PRAGMA busy_timeout=200')
    if not readonly: db.execute('PRAGMA max_page_count=32768')  # 128 MiB at default 4 KiB pages.
    try:
        with db: yield db
    finally: db.close()

def initialize(path):
    Path(path).parent.mkdir(parents=True,exist_ok=True)
    with connect(path) as db:
        db.execute('PRAGMA journal_mode=WAL')
        db.executescript("""
        CREATE TABLE IF NOT EXISTS events(event_id TEXT PRIMARY KEY,event_type TEXT NOT NULL,event_at TEXT NOT NULL,received_at TEXT NOT NULL,user_pseudo TEXT NOT NULL,session_id TEXT NOT NULL,search_id TEXT,build TEXT NOT NULL,algorithm TEXT NOT NULL,platform TEXT NOT NULL,source TEXT NOT NULL,cohort TEXT NOT NULL,payload TEXT NOT NULL);
        CREATE INDEX IF NOT EXISTS events_at ON events(event_at);
        CREATE INDEX IF NOT EXISTS events_search ON events(user_pseudo,search_id,event_at);
        CREATE TABLE IF NOT EXISTS quality(name TEXT PRIMARY KEY,value INTEGER NOT NULL);
        CREATE TABLE IF NOT EXISTS tombstones(user_pseudo TEXT PRIMARY KEY,deleted_at TEXT NOT NULL);
        PRAGMA user_version=1;
        """)

def collect(path,items,cohort='observed'):
    if not isinstance(items,list) or not 1<=len(items)<=8: raise ValueError('batch')
    valid=[];invalid=0
    for raw in items:
        try: valid.append(validate(raw))
        except (ValueError,KeyError,TypeError,OverflowError,AttributeError): invalid+=1
    added=duplicates=erased=0
    with connect(path) as db:
        db.execute('BEGIN IMMEDIATE')
        count=db.execute('SELECT count(*) FROM events').fetchone()[0]
        for event in valid:
            if db.execute('SELECT 1 FROM tombstones WHERE user_pseudo=?',(event['user_pseudo'],)).fetchone(): erased+=1;continue
            if db.execute('SELECT 1 FROM events WHERE event_id=?',(event['event_id'],)).fetchone(): duplicates+=1;continue
            if count+added>=MAX_ROWS: raise ValueError('capacity: run retention')
            db.execute('INSERT INTO events VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)',(event['event_id'],event['event_type'],event['timestamp'],utcnow(),event['user_pseudo'],event['session_id'],event.get('search_id'),event['build_version'],event['algorithm_version'],event['platform'],event['source'],cohort,json.dumps(event,separators=(',',':'))));added+=1
        for name,value in [('invalid',invalid),('duplicates',duplicates),('erased_rejected',erased),('accepted',added)]:
            db.execute('INSERT INTO quality VALUES(?,?) ON CONFLICT(name) DO UPDATE SET value=value+excluded.value',(name,value))
    return dict(accepted=added,duplicates=duplicates,invalid=invalid,erased=erased)

def filters(params):
    end=datetime.fromisoformat(params.get('to',[utcnow()])[0].replace('Z','+00:00'))
    start=datetime.fromisoformat(params.get('from',[(end-timedelta(days=7)).isoformat()])[0].replace('Z','+00:00'))
    if start.tzinfo is None or end.tzinfo is None or not timedelta(0)<end-start<=timedelta(days=31): raise ValueError('period: 1 second to 31 days')
    clauses=['event_at>=?','event_at<=?','cohort=?'];values=[start.astimezone(UTC).isoformat(),end.astimezone(UTC).isoformat(),params.get('cohort',['observed'])[0]]
    if values[-1] not in {'observed','test','synthetic'}: raise ValueError('cohort')
    for field,key in [('build','build'),('algorithm','algorithm'),('platform','platform'),('search_id','search'),('user_pseudo','user')]:
        if params.get(key,[''])[0]: clauses.append(field+'=?');values.append(params[key][0][:64])
    return ' AND '.join(clauses),values

def percentile(values,q): return sorted(values)[max(0,math.ceil(len(values)*q)-1)] if values else None

def report(path,params):
    where,args=filters(params)
    with connect(path,True) as db:
        rows=db.execute('SELECT * FROM events WHERE '+where+' ORDER BY event_at,event_id LIMIT ?',args+[LIMIT+1]).fetchall()
        quality={r['name']:r['value'] for r in db.execute('SELECT * FROM quality')}
    truncated=len(rows)>LIMIT;rows=rows[:LIMIT];counts={};users={};searches={};latencies=[]
    for row in rows:
        event=json.loads(row['payload']);kind=row['event_type'];counts[kind]=counts.get(kind,0)+1
        users.setdefault(row['user_pseudo'],set()).add(row['event_at'][:10])
        if kind=='operation_finished' and 'duration_ms' in event['properties']:latencies.append(event['properties']['duration_ms'])
        if row['search_id']:
            key=(row['user_pseudo'],row['search_id']);searches.setdefault(key,[]).append(event)
    samples=[];states=[];now=datetime.now(UTC)
    for (user,search),events in searches.items():
        starts=[e for e in events if e['event_type']=='search_started'];matches=[e for e in events if e['event_type']=='match_presented'];choices=[e for e in events if e['event_type']=='proposal_chosen'];closed=any(e['event_type']=='search_closed' for e in events)
        if starts and choices:
            delta=(datetime.fromisoformat(choices[0]['timestamp'])-datetime.fromisoformat(starts[0]['timestamp'])).total_seconds()*1000
            if delta>=0:samples.append(delta)
        progress=[e for e in events if e['event_type']=='search_progress'];reason=progress[-1]['properties'].get('reason','unknown') if progress else 'unknown'
        last=events[-1]['timestamp'];inactive=not choices and not closed and (now-datetime.fromisoformat(last)).total_seconds()>1800
        states.append(dict(user=user,search=search,events=len(events),matches=bool(matches),chosen=bool(choices),state='chosen' if choices else 'explicit_close' if closed else 'inactivity_inferred' if inactive else 'no_candidates' if reason=='no_candidates' else 'awaiting_signals' if reason not in {'unknown','ready'} else 'open',readiness_reason=reason,last_event=last,censored_start=not bool(starts)))
    blockers={}
    for state in states:
        if not state['chosen']:blockers[state['readiness_reason']]=blockers.get(state['readiness_reason'],0)+1
    offset=min(100000,max(0,int(params.get('offset',['0'])[0])));limit=min(100,max(1,int(params.get('limit',['25'])[0])))
    detail=[]
    if params.get('search'):
        for row in rows[offset:offset+limit]:detail.append(dict(event=json.loads(row['payload']),received_at=row['received_at']))
    return dict(generated_at=utcnow(),latest_received=max((r['received_at'] for r in rows),default=None),quality=dict(counters_global=quality,truncated=truncated,event_cap=LIMIT,observed_events=len(rows),missing_events_possible=True,source='client observations / response confirmations; no server attestation'),active_users=len(users),returning_users=sum(len(days)>1 for days in users.values()),counts=counts,readiness_reasons=blockers,search_status_counts={key:sum(state['state']==key for state in states) for key in ['chosen','explicit_close','inactivity_inferred','no_candidates','awaiting_signals','open']},funnel=dict(searches_observed=len(searches),starts_observed=sum(any(e['event_type']=='search_started' for e in es) for es in searches.values()),match_searches=sum(s['matches'] for s in states),chosen_searches=sum(s['chosen'] for s in states)),choice_time_ms=dict(n=len(samples),median=percentile(samples,.5),p95=percentile(samples,.95)),latency_ms=dict(n=len(latencies),median=percentile(latencies,.5),p95=percentile(latencies,.95)),searches=sorted(states,key=lambda s:s['last_event'],reverse=True)[offset:offset+limit],search_count=len(states),offset=offset,limit=limit,details=detail)

class BoundedServer(ThreadingMixIn,HTTPServer):
    daemon_threads=True
    def __init__(self,*args,**kwargs):self.slots=threading.BoundedSemaphore(8);self.rate_lock=threading.Lock();self.rate_at=time.monotonic();self.rate_count=0;super().__init__(*args,**kwargs)
    def process_request(self,request,address):
        if not self.slots.acquire(False):request.close();return
        try: super().process_request(request,address)
        except BaseException:self.slots.release();raise
    def process_request_thread(self,request,address):
        try:super().process_request_thread(request,address)
        finally:self.slots.release()

class Handler(BaseHTTPRequestHandler):
    server_version='GAAS-Analytics/1'
    def setup(self):super().setup();self.connection.settimeout(2)
    def log_message(self,*args):pass  # No IP/URL/auth logging.
    def reply(self,status,value=None,kind='application/json'):
        body=(json.dumps(value).encode() if kind=='application/json' else value) if value is not None else b''
        self.send_response(status);self.send_header('Content-Type',kind);self.send_header('Content-Length',str(len(body)));self.send_header('Cache-Control','no-store');self.send_header('X-Content-Type-Options','nosniff');self.send_header('Referrer-Policy','no-referrer');self.send_header('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self'; connect-src 'self'; frame-ancestors 'none'")
        origin=self.headers.get('Origin')
        if self.server.mode=='collector' and origin and origin in self.server.origins:self.send_header('Access-Control-Allow-Origin',origin);self.send_header('Vary','Origin')
        if status==401:self.send_header('WWW-Authenticate','Basic realm="GAAS beta admin"')
        self.end_headers()
        try:self.wfile.write(body)
        except (BrokenPipeError,ConnectionResetError):pass
    def authorized(self):
        expected='Basic '+base64.b64encode(('admin:'+self.server.password).encode()).decode()
        return hmac.compare_digest(self.headers.get('Authorization',''),expected)
    def do_OPTIONS(self):
        if self.server.mode!='collector' or self.headers.get('Origin') not in self.server.origins:return self.reply(403)
        self.send_response(204);self.send_header('Access-Control-Allow-Origin',self.headers['Origin']);self.send_header('Access-Control-Allow-Methods','POST, OPTIONS');self.send_header('Access-Control-Allow-Headers','Content-Type');self.send_header('Content-Length','0');self.end_headers()
    def do_POST(self):
        if self.server.mode!='collector' or self.path!='/v1/events':return self.reply(404)
        if not self.server.enabled:return self.reply(503,{'error':'disabled'})
        if self.headers.get('Origin') and self.headers['Origin'] not in self.server.origins:return self.reply(403)
        with self.server.rate_lock:
            if time.monotonic()-self.server.rate_at>=60:self.server.rate_at=time.monotonic();self.server.rate_count=0
            self.server.rate_count+=1;limited=self.server.rate_count>120
        if limited:return self.reply(429)
        try:
            size=int(self.headers.get('Content-Length','0'))
            if not 0<size<=32768 or 'application/json' not in self.headers.get('Content-Type',''):return self.reply(413)
            raw=self.rfile.read(size)
            if len(raw)!=size:return self.reply(400)
            payload=json.loads(raw)
            result=collect(self.server.db,payload.get('events'),self.server.cohort)
            self.reply(202,result)
        except (ValueError,TypeError,AttributeError):self.reply(400,{'error':'invalid_batch'})
        except (sqlite3.Error,OSError):self.reply(503,{'error':'storage_unavailable'})
    def do_GET(self):
        if self.server.mode!='admin':return self.reply(404)
        if not self.authorized():return self.reply(401)
        path=urlparse(self.path)
        try:
            if path.path=='/api/report':return self.reply(200,report(self.server.db,parse_qs(path.query)))
            name={'/':'index.html','/app.js':'app.js','/style.css':'style.css'}.get(path.path)
            if not name:return self.reply(404)
            kind={'index.html':'text/html; charset=utf-8','app.js':'text/javascript; charset=utf-8','style.css':'text/css; charset=utf-8'}[name]
            self.reply(200,(Path(__file__).parent/'static'/name).read_bytes(),kind)
        except (ValueError,OverflowError):self.reply(400,{'error':'invalid_filters'})
        except (sqlite3.Error,OSError):self.reply(503,{'error':'analytics_unavailable'})

def make_server(mode,path,port,password='',origins=(),cohort='observed',enabled=True):
    if cohort not in {'observed','test','synthetic'}:raise ValueError('Invalid cohort')
    if mode=='admin' and len(password)<16:raise ValueError('Admin password must contain at least 16 characters')
    if mode=='collector':initialize(path)
    server=BoundedServer(('127.0.0.1',port),Handler);server.mode=mode;server.db=path;server.password=password;server.origins=set(origins);server.cohort=cohort;server.enabled=enabled;return server

def main():
    parser=argparse.ArgumentParser();parser.add_argument('command',choices=['collector','admin','demo','export','purge','erase']);parser.add_argument('--db',default=os.environ.get('GAAS_ANALYTICS_DB','./data/beta.sqlite3'));parser.add_argument('--port',type=int);parser.add_argument('--days',type=int,default=30);parser.add_argument('--user');args=parser.parse_args()
    if args.command in {'collector','admin'}:
        server=make_server(args.command,args.db,args.port if args.port is not None else (8765 if args.command=='collector' else 8766),os.environ.get('GAAS_ANALYTICS_ADMIN_PASSWORD',''),os.environ.get('GAAS_ANALYTICS_ORIGINS','http://localhost:8081').split(','),os.environ.get('GAAS_ANALYTICS_COHORT','observed'),os.environ.get('GAAS_ANALYTICS_ENABLED','false')=='true')
        print(f'{args.command} http://127.0.0.1:{server.server_port}',flush=True)
        try:server.serve_forever()
        except KeyboardInterrupt:pass
        finally:server.server_close()
    elif args.command=='demo':
        initialize(args.db)
        for i in range(12):
            user=str(uuid4());search=str(uuid4());session=str(uuid4());base=datetime.now(UTC)-timedelta(minutes=i*3+5)
            kinds=['search_started','card_viewed','action_confirmed','match_presented','proposal_chosen','viewing_declared','rating_declared'] if i%3 else ['search_started','card_viewed','message_failed']
            events=[dict(event_id=str(uuid4()),event_type=kind,schema_version=1,timestamp=(base+timedelta(seconds=n*4)).isoformat(),build_version='demo',algorithm_version='demo',session_id=session,search_id=search,user_pseudo=user,platform='web',source='client_observed',properties={'duration_ms':20} if kind=='card_viewed' else {}) for n,kind in enumerate(kinds)]
            collect(args.db,events,'synthetic')
        print('Synthetic demo only; select cohort=synthetic')
    elif args.command=='export':
        with connect(args.db,True) as db:
            for row in db.execute('SELECT payload,received_at,cohort FROM events ORDER BY event_at,event_id'):print(json.dumps(dict(event=json.loads(row['payload']),received_at=row['received_at'],cohort=row['cohort'])))
    else:
        if args.command=='purge' and not 1<=args.days<=365:parser.error('--days must be 1..365')
        with connect(args.db) as db:
            if args.command=='erase':
                user=uuid(args.user);db.execute('INSERT OR IGNORE INTO tombstones VALUES(?,?)',(user,utcnow()));result=db.execute('DELETE FROM events WHERE user_pseudo=?',(user,))
            else:result=db.execute('DELETE FROM events WHERE received_at<?',((datetime.now(UTC)-timedelta(days=args.days)).isoformat(),))
            print('Removed analytics rows:',result.rowcount)
        with connect(args.db) as db:db.execute('PRAGMA wal_checkpoint(TRUNCATE)');db.execute('VACUUM')

if __name__=='__main__':main()
