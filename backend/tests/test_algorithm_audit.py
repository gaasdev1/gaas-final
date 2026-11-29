"""Characterize the current algorithm, including defects; do not change production.

Synthetic fixtures only. Database cases use discovery_database's guarded local DB.
The JSON runner is reproducible with --output; no Auth, model or network calls.
"""
import argparse,json,os,unittest
from copy import deepcopy
from datetime import datetime,timezone
from pathlib import Path
from uuid import uuid4
from sqlalchemy import text
from fastapi import HTTPException
from app.discovery import adaptive,guided,store
from app.discovery.contracts import DiscoveryIntent,DurablePreferences
from app.discovery.ranking import hard_match

NOW=datetime(2026,11,27,tzinfo=timezone.utc)
def card(i,**extra):
    return {'id':str(i),'title':'TEST ONLY '+str(i),'content_type':'movie','genres':['Drama'],
      'tags':['journey'],'runtime_minutes':90,'language':'it','release_year':2000,
      'release_date':'2000-01-01','is_adult':False,'image_url':'https://example.com/test-only.jpg',
      'popularity':0,**extra}

def evaluate(cards,decisions,intent=None,prefs=None,learned=None,previous=None):
    intent=intent or DiscoveryIntent();prefs=prefs or DurablePreferences()
    eligible=[c for c in cards if c.get('title') and c.get('image_url') and hard_match(c,intent,'IT',14,now=NOW)]
    pre=adaptive.rank(eligible,prefs,learned or {},intent,decisions,'audit-fixed-seed')
    rejected={str(d['content_id']) for d in decisions if d['decision_kind']=='not_now'}
    pre=[c for c in pre if c['id'] not in rejected];post=adaptive.diverse_final(pre)
    progress=adaptive.readiness(decisions,eligible,post,intent,previous)
    _,positive,negative=adaptive.evidence(decisions,{c['id']:c for c in eligible})
    missing=[]
    if progress['informative_decisions']<8:missing.append('decisions')
    if len(positive)<2:missing.append('interests')
    if len(progress['dimensions'])<2:missing.append('dimensions')
    if not post or post[0]['affinity']['score']<=0:missing.append('positive_leader')
    if progress['stable_updates']<2:missing.append('stability')
    return {'eligible':len(eligible),'eligible_interests':len(positive),'eligible_discards':len(negative),
      'progress':progress,'missing':missing,'before_diversity':pre,'after_diversity':post}

def sequence(cards,decisions,**kwargs):
    previous=evaluate(cards,decisions[:-1],**kwargs)['progress'] if decisions else None
    return evaluate(cards,decisions,previous=previous,**kwargs)

def scenarios():
    base=[card(i) if i<9 else card(i,genres=['Comedy'],tags=['other'],runtime_minutes=150,language='en',release_year=2020,release_date='2020-01-01') for i in range(12)]
    ds=[{'content_id':str(i),'decision_kind':'interested' if i<3 else 'not_now'} for i in range(8)]
    result={}
    result['new_user']=evaluate(base,[])
    result['consistent_history_no_session']=evaluate(base,[],prefs=DurablePreferences(favorite_genres=['Drama']),learned={'drama':3})
    result['concentrated_tastes']=sequence(base,ds)
    varied=[card(i,genres=[['Drama','Comedy','Action','Horror'][i%4]],tags=['unique'+str(i)],runtime_minutes=30+30*i,language=['it','en','fr','es'][i%4],release_year=1950+10*i,release_date=str(1950+10*i)+'-01-01') for i in range(8)]
    result['varied_tastes']=sequence(varied,[{'content_id':str(i),'decision_kind':'interested'} for i in range(8)])
    result['broad_explicit_constraints']=sequence(varied,[{'content_id':str(i),'decision_kind':'interested'} for i in range(8)],intent=DiscoveryIntent(max_minutes=360,min_year=1900))
    result['only_discards']=sequence(base,[{'content_id':str(i),'decision_kind':'not_now'} for i in range(8)])
    two=[{'content_id':str(i),'decision_kind':'interested' if i<2 else 'not_now'} for i in range(8)]
    result['two_interests_no_dimensions']=sequence(base,two)
    precise=DiscoveryIntent(genres=['Drama'],max_minutes=100,languages=['it'],min_year=1990)
    result['precise_explicit_criteria']=sequence(base+[card('extraA'),card('extraB',genres=['Drama','Romance'],tags=['journey','quiet'],runtime_minutes=100,release_year=1995,release_date='1995-01-01')],two,intent=precise)
    result['incompatible_constraints']=sequence(base,ds,intent=DiscoveryIntent(genres=['Drama'],exclude_genres=['Drama']))
    result['two_remaining_proposals']=sequence(base[:8],two,intent=precise)
    result['zero_candidates']=sequence(base,ds,intent=DiscoveryIntent(max_minutes=5))
    incomplete=[card('no_duration',runtime_minutes=None),card('no_release',release_date=None),card('no_artwork',image_url=None),card('no_language',language=None),card('valid')]
    result['incomplete_metadata']=evaluate(incomplete,[],intent=precise)
    result['direction_change']=evaluate(base,[],intent=DiscoveryIntent(genres=['Comedy'],languages=['en']))
    history_cards=[card('D'),card('C',genres=['Comedy'])]
    result['rating_before']=evaluate(history_cards,[],learned={'drama':3})
    result['rating_after_replacement']=evaluate(history_cards,[],learned={'drama':-4})
    result['receipt_or_read_replay']=evaluate(base,ds,previous=result['concentrated_tastes']['progress'])
    unseen=[card(0,tags=['a']),card(1,tags=['b']),card(2,tags=['a','b'])]
    result['unshown_proposal']=evaluate(unseen,[{'content_id':str(i),'decision_kind':'interested'} for i in range(2)])
    # These were legitimate decisions when recorded, but six IDs are no longer eligible.
    removed=[card(i) for i in range(8)];narrow=[card(0),card(1),card('unseen')]
    before=evaluate(removed,two[:-1],intent=precise)
    first=evaluate(narrow,two[:-1],intent=precise,previous=before['progress'])
    result['ineligible_decisions_still_count']=evaluate(narrow,two,intent=precise,previous=first['progress'])
    language_cards=[card(i,language='it' if i%2==0 else 'en',tags=[]) for i in range(12)]
    language_decisions=[{'content_id':str(i),'decision_kind':'interested' if i in [0,2,4] else 'not_now'} for i in range(8)]
    result['one_language_dimension_counted_twice']=sequence(language_cards,language_decisions,intent=DiscoveryIntent(languages=['it','en']))
    return result

class AlgorithmAuditTests(unittest.TestCase):
    def test_all_scenarios_follow_current_gates_and_contribution_sums(self):
        data=scenarios()
        for name,case in data.items():
            for c in case['after_diversity']:
                self.assertAlmostEqual(sum(p['value'] for p in c['affinity']['contributions']),c['affinity']['score'],places=3,msg=name)
        for name in ['new_user','consistent_history_no_session','varied_tastes','only_discards','two_interests_no_dimensions','incompatible_constraints','zero_candidates','incomplete_metadata','direction_change']:
            self.assertFalse(data[name]['progress']['ready'],name)
        self.assertTrue(data['concentrated_tastes']['progress']['ready'])
        self.assertTrue(data['precise_explicit_criteria']['progress']['ready'])
        self.assertTrue(data['two_remaining_proposals']['progress']['ready'])
        self.assertEqual(len(data['two_remaining_proposals']['after_diversity']),2)
        self.assertEqual(data['receipt_or_read_replay']['progress']['stable_updates'],data['concentrated_tastes']['progress']['stable_updates'])
        self.assertEqual(data['unshown_proposal']['after_diversity'][0]['id'],'2')

    def test_language_case_is_accepted_by_contract_but_not_normalized_by_filter(self):
        lower=DiscoveryIntent(languages=['it']);upper=DiscoveryIntent(languages=['IT'])
        self.assertTrue(hard_match(card(0),lower,'IT',14,now=NOW))
        self.assertFalse(hard_match(card(0),upper,'IT',14,now=NOW))

    def test_distinct_informative_count_includes_ids_outside_the_current_eligible_catalog(self):
        case=scenarios()['ineligible_decisions_still_count']
        self.assertEqual(case['progress']['informative_decisions'],8)
        self.assertEqual(case['eligible_interests'],2)
        self.assertEqual(case['eligible'],3)
        self.assertTrue(case['progress']['ready'])

    def test_explicit_and_inferred_language_count_as_one_dimension(self):
        case=scenarios()['one_language_dimension_counted_twice']
        self.assertEqual(case['progress']['dimensions'],['language'])
        self.assertFalse(case['progress']['ready'])

    def test_explicit_dimensions_count_even_when_their_bounds_do_not_narrow_this_catalog(self):
        cases=scenarios();broad=cases['broad_explicit_constraints'];varied=cases['varied_tastes']
        self.assertEqual(broad['eligible'],varied['eligible'])
        self.assertEqual(broad['progress']['dimensions'],['duration','year'])
        self.assertTrue(broad['progress']['ready']);self.assertFalse(varied['progress']['ready'])

@unittest.skipUnless(os.getenv('GAAS_TEST_POSTGRES')=='1','Requires guarded local PostgreSQL')
class AlgorithmDatabaseAuditTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        from test_guided import GuidedTests
        self.fixture=GuidedTests();await self.fixture.asyncSetUp()
    async def asyncTearDown(self):await self.fixture.asyncTearDown()

    async def test_ready_is_not_presentable_after_catalog_support_changes(self):
        f=self.fixture;db=f.db;genre=uuid4()
        await db.execute(text("INSERT INTO genres(id,name) VALUES(:id,'Drama')"),{'id':genre})
        await db.execute(text('INSERT INTO content_genres(content_id,genre_id) SELECT id,:g FROM content'),{'g':genre})
        await db.execute(text('INSERT INTO movie_details(content_id,runtime_minutes) SELECT id,90 FROM content'))
        await db.execute(text("UPDATE content SET original_language='it'"))
        from app.discovery.catalog import _vocabulary
        _vocabulary.pop(db.bind,None);db.info.pop('gaas_vocabulary',None)
        previous=await store.state(db,f.user)
        state=await store.update(db,f.user,previous,DiscoveryIntent(genres=['Drama'],max_minutes=100).model_dump(mode='json'),[])
        await db.commit();session=await guided.start(db,f.user,state['feed_revision']);f.sid=__import__('uuid').UUID(session['id'])
        for i in range(8):saved=await f.send(i,'interested' if i<3 else 'not_now')
        self.assertTrue(saved['guided_session']['readiness']['ready'])
        row=await guided.read(db,f.user,f.sid)
        await db.execute(text('UPDATE content SET is_adult=true WHERE id=ANY(:ids)'),{'ids':row['final_ids'][:2]});await db.commit()
        observed=await guided.public(db,row)
        self.assertEqual(observed['persisted_status'],'READY');self.assertEqual(observed['status'],'ACTIVE')
        self.assertFalse(observed['readiness']['ready']);self.assertFalse(observed['presentable']);self.assertEqual(observed['final_items'],[])
        self.assertTrue(observed['result_notice'])
        self.assertEqual((await guided.read(db,f.user,f.sid))['status'],'READY')
        cards,ranked,decisions,intent=await guided.ranked_candidates(db,dict(row))
        actual=adaptive.readiness(decisions,cards,ranked,intent,guided.metadata(row)['readiness'])
        self.assertFalse(actual['ready'])

    async def test_feed_records_the_whole_delivered_batch_in_seen_ids(self):
        from app.discovery.feed_page import page
        f=self.fixture;result=await page(f.db,f.user,f.state['feed_revision'],limit=20)
        seen=await f.db.scalar(text('SELECT cardinality(seen_ids) FROM discovery_states WHERE user_id=:u'),{'u':f.user})
        self.assertEqual(len(result['items']),20);self.assertEqual(seen,20)

    async def test_current_session_discard_remains_excluded_when_profile_calls_it_expired(self):
        from app.discovery.feed_page import read_snapshot
        from app.discovery.signals import profile_summary
        f=self.fixture;await f.send(0,'not_now')
        await f.db.execute(text("UPDATE swipes SET updated_at=now()-interval '25 hours' WHERE user_id=:u"),{'u':f.user});await f.db.commit()
        profile=await profile_summary(f.db,f.user)
        page=await read_snapshot(f.db,f.user,f.state['feed_revision'])
        self.assertEqual(profile['activity']['not_now_expired'],1)
        self.assertNotIn(str(f.cards[0]),[str(c['id']) for c in page['rows']])

    async def test_new_conflicting_filters_are_rejected_before_candidate_ranking(self):
        f=self.fixture
        await f.db.execute(text("INSERT INTO genres(id,name) VALUES(:g,'Drama')"),{'g':uuid4()})
        await f.db.execute(text('INSERT INTO content_genres(content_id,genre_id) SELECT :c,id FROM genres'),{'c':f.cards[0]})
        await f.db.commit()
        from app.discovery.catalog import _vocabulary
        _vocabulary.pop(f.db.bind,None);f.db.info.pop('gaas_vocabulary',None)
        with self.assertRaises(HTTPException) as error:
            await store.validate_terms(f.db,DiscoveryIntent(genres=['Drama'],exclude_genres=['Drama']))
        self.assertEqual(error.exception.status_code,422)
        self.assertEqual(error.exception.detail['code'],'conflicting_genres')

    async def test_chat_candidate_lookup_and_feed_exclude_neutral_consumption(self):
        from app.discovery.consumption import mark
        from app.discovery.search import candidates
        from app.discovery.feed_page import read_snapshot
        f=self.fixture;content=min(f.cards,key=str)
        await mark(f.db,f.user,content,True,uuid4())
        found=await candidates(f.db,'TEST',DiscoveryIntent(),user_id=f.user)
        feed=await read_snapshot(f.db,f.user,f.state['feed_revision'])
        self.assertNotIn(str(content),[c['id'] for c in found])
        self.assertNotIn(str(content),[str(c['id']) for c in feed['rows']])

if __name__=='__main__':
    parser=argparse.ArgumentParser();parser.add_argument('--output',type=Path,required=True);args=parser.parse_args()
    args.output.write_text(json.dumps({'synthetic_only':True,'scenarios':scenarios()},indent=2))
