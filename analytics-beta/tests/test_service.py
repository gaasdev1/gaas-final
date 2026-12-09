import base64
import json
from pathlib import Path
import sqlite3
import sys
import tempfile
import threading
import unittest
from datetime import datetime,timezone,timedelta
from urllib.request import Request,urlopen
from urllib.error import HTTPError
from uuid import uuid4
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
import service as s

def event(kind='card_viewed',**updates):
    value=dict(event_id=str(uuid4()),event_type=kind,schema_version=1,timestamp=s.utcnow(),build_version='test',algorithm_version='v1',session_id=str(uuid4()),search_id=str(uuid4()),user_pseudo=str(uuid4()),platform='ios',source='client_observed',properties={})
    value.update(updates);return value

class Tests(unittest.TestCase):
    def setUp(self):root=Path(__file__).resolve().parents[1]/'data';root.mkdir(exist_ok=True);self.temp=tempfile.TemporaryDirectory(dir=root);self.db=str(Path(self.temp.name)/'analytics.db');s.initialize(self.db);self.servers=[]
    def tearDown(self):
        for server,thread in self.servers:server.shutdown();server.server_close();thread.join()
        self.temp.cleanup()
    def server(self,mode='collector',**kwargs):
        server=s.make_server(mode,self.db,0,**kwargs);thread=threading.Thread(target=server.serve_forever,daemon=True);thread.start();self.servers.append((server,thread));return 'http://127.0.0.1:'+str(server.server_port)
    def request(self,url,payload=None,headers=None):
        req=Request(url,data=json.dumps(payload).encode() if payload is not None else None,headers={'Content-Type':'application/json',**(headers or {})})
        try:
            with urlopen(req,timeout=3) as r:return r.status,r.read()
        except HTTPError as e:
            try:return e.code,e.read()
            finally:e.close()
    def test_contract_privacy_dedupe_out_of_order(self):
        e=event(properties={'duration_ms':22,'email':'private@example.invalid','text':'SECRET'},email='SECRET',access_token='SECRET')
        bad=event(properties={'duration_ms':-1});self.assertEqual(s.collect(self.db,[e,e,bad]),dict(accepted=1,duplicates=1,invalid=1,erased=0))
        past=event(timestamp=(datetime.now(timezone.utc)-timedelta(hours=1)).isoformat());s.collect(self.db,[past])
        with s.connect(self.db,True) as db:
            rows=db.execute('SELECT * FROM events ORDER BY event_at').fetchall();self.assertEqual(rows[0]['event_id'],past['event_id']);payload=rows[1]['payload'];self.assertNotIn('SECRET',payload);self.assertNotIn('email',payload);self.assertNotEqual(rows[1]['event_at'],rows[1]['received_at'])
    def test_invalid_versions_and_numbers_are_dropped(self):
        rows=[event(schema_version=2),event(user_pseudo='email@example.com'),event(properties={'duration_ms':float('nan')}),event(timestamp='2020-01-01T00:00:00Z'),event(event_type=['bad'])]
        self.assertEqual(s.collect(self.db,rows)['invalid'],5)
        with self.assertRaises(ValueError):s.collect(self.db,[event()]*9)
    def test_dashboard_admin_readonly_and_collector_isolation(self):
        e=event();collector=self.server(cohort='test',origins=['http://localhost:8081']);admin=self.server('admin',password='TEST_PASSWORD_123456')
        self.assertEqual(self.request(collector+'/v1/events',{'events':[e]})[0],202)
        self.assertEqual(self.request(collector+'/api/report')[0],404)
        self.assertEqual(self.request(admin+'/api/report')[0],401)
        self.assertEqual(self.request(admin+'/app.js')[0],401)
        auth={'Authorization':'Basic '+base64.b64encode(b'admin:TEST_PASSWORD_123456').decode()}
        code,body=self.request(admin+'/api/report?cohort=test',headers=auth);self.assertEqual(code,200);self.assertEqual(json.loads(body)['active_users'],1)
        self.assertEqual(self.request(admin+'/v1/events',{'events':[e]},auth)[0],404)
        with s.connect(self.db,True) as db:
            with self.assertRaises(sqlite3.OperationalError):db.execute('DELETE FROM events')
        self.assertEqual(self.request(collector+'/v1/events',{'events':[event()]},{'Origin':'https://unapproved.invalid'})[0],403)
    def test_disabled_saturation_and_missing_storage(self):
        collector=self.server(enabled=False);self.assertEqual(self.request(collector+'/v1/events',{'events':[event()]})[0],503)
        prior=s.MAX_ROWS;s.MAX_ROWS=1
        try:
            s.collect(self.db,[event()])
            with self.assertRaises(ValueError):s.collect(self.db,[event()])
        finally:s.MAX_ROWS=prior
        self.assertLess(Path(self.db).stat().st_size,1024*1024)
    def test_search_funnel_durations_cohorts_and_censored_start(self):
        search=str(uuid4());user=str(uuid4());base=datetime.now(timezone.utc)-timedelta(minutes=2)
        rows=[event(kind,search_id=search,user_pseudo=user,timestamp=(base+timedelta(seconds=n*10)).isoformat()) for n,kind in enumerate(['search_started','match_presented','proposal_chosen'])]
        s.collect(self.db,list(reversed(rows)));s.collect(self.db,[event()],'synthetic')
        r=s.report(self.db,{});self.assertEqual(r['funnel']['chosen_searches'],1);self.assertEqual(r['choice_time_ms'],{'n':1,'median':20000,'p95':20000});self.assertEqual(r['quality']['observed_events'],3)
        self.assertEqual(s.report(self.db,{'cohort':['synthetic']})['quality']['observed_events'],1)
        with self.assertRaises(ValueError):s.report(self.db,{'from':['2020-01-01T00:00:00Z']})
        detail=s.report(self.db,{'search':[search],'limit':['1']});self.assertEqual(len(detail['details']),1)
    def test_readiness_snapshots_and_contract_parity(self):
        user=str(uuid4());search=str(uuid4());e=event('search_progress',user_pseudo=user,search_id=search,properties={'reason':'no_candidates'})
        s.collect(self.db,[e]);r=s.report(self.db,{})
        self.assertEqual(r['search_status_counts']['no_candidates'],1);self.assertEqual(r['readiness_reasons'],{'no_candidates':1})
        schema=json.loads((Path(s.__file__).parent/'event.schema.json').read_text(encoding='utf-8'));self.assertEqual(set(schema['properties']['event_type']['enum']),s.TYPES)
    def test_tombstone_prevents_replay(self):
        e=event();s.collect(self.db,[e])
        with s.connect(self.db) as db:db.execute('INSERT INTO tombstones VALUES(?,?)',(e['user_pseudo'],s.utcnow()));db.execute('DELETE FROM events WHERE user_pseudo=?',(e['user_pseudo'],))
        self.assertEqual(s.collect(self.db,[e])['erased'],1)
    def test_malformed_batch_does_not_touch_app(self):
        collector=self.server()
        self.assertEqual(self.request(collector+'/v1/events',{'events':[{'token':'SECRET'}]})[0],202)
        self.assertEqual(s.report(self.db,{})['quality']['observed_events'],0)
        self.assertEqual(self.request(collector+'/v1/events',{'events':'invalid'})[0],400)

if __name__=='__main__':unittest.main()
