"""Regression acceptance for F1/F2/F3. All DB writes are guarded test fixtures."""
import json,os,unittest
from pathlib import Path
from uuid import uuid4,UUID
from sqlalchemy import text,event
from fastapi import HTTPException
from app.discovery import adaptive,guided,store
from app.discovery.contracts import DiscoveryIntent
from test_algorithm_audit import scenarios

class CanonicalReadinessTests(unittest.TestCase):
    def test_every_explicit_axis_has_the_same_identity_as_its_inferred_axis(self):
        self.assertEqual(adaptive.canonical_dimensions(['languages','language','max_minutes','duration','genres','platform_required','availability','min_year','max_year','year']),{'language','duration','genres','availability','year'})

    def test_ranking_scores_order_and_contributions_are_unchanged_in_all_audit_cases(self):
        golden=json.loads((Path(__file__).parent/'fixtures/algorithm_rank_golden.json').read_text(encoding='utf-8'))
        for name,data in scenarios().items():
            for phase in ['before_diversity','after_diversity']:
                self.assertEqual([[c['id'],c['affinity']['score'],c['affinity']['contributions']] for c in data[phase]],golden[name][phase],(name,phase))

    def test_read_validation_does_not_create_stability_for_a_new_evidence_digest(self):
        from test_algorithm_audit import card
        cards=[card(i) for i in range(12)]
        ds=[{'content_id':str(i),'decision_kind':'interested' if i<3 else 'not_now'} for i in range(8)]
        intent=DiscoveryIntent(genres=['Drama'],max_minutes=100)
        from test_algorithm_audit import sequence
        prior=sequence(cards,ds,intent=intent)['progress']
        changed=ds+[{'content_id':'9','decision_kind':'not_now'}]
        ranked=adaptive.diverse_final([c for c in adaptive.rank(cards,__import__('app.discovery.contracts',fromlist=['DurablePreferences']).DurablePreferences(),{},intent,changed,'audit-fixed-seed') if c['id'] not in {d['content_id'] for d in changed if d['decision_kind']=='not_now'}])
        current=adaptive.readiness(changed,cards,ranked,intent,prior,advance_stability=False)
        self.assertEqual(current['stable_updates'],0);self.assertFalse(current['ready'])

@unittest.skipUnless(os.getenv('GAAS_TEST_POSTGRES')=='1','Requires guarded local PostgreSQL')
class CurrentResultTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        from test_guided import GuidedTests
        self.f=GuidedTests();await self.f.asyncSetUp()
    async def asyncTearDown(self):await self.f.asyncTearDown()

    async def prepare_ready(self):
        f=self.f;db=f.db;genre=uuid4()
        await db.execute(text("INSERT INTO genres(id,name) VALUES(:g,'Drama')"),{'g':genre})
        await db.execute(text('INSERT INTO content_genres(content_id,genre_id) SELECT id,:g FROM content'),{'g':genre})
        await db.execute(text('INSERT INTO movie_details(content_id,runtime_minutes) SELECT id,90 FROM content'))
        await db.execute(text("UPDATE content SET original_language='it'"))
        from app.discovery.catalog import _vocabulary
        _vocabulary.pop(db.bind,None);db.info.pop('gaas_vocabulary',None)
        previous=await store.state(db,f.user)
        f.state=await store.update(db,f.user,previous,DiscoveryIntent(genres=['Drama'],max_minutes=100).model_dump(mode='json'),[])
        await db.commit();session=await guided.start(db,f.user,f.state['feed_revision']);f.sid=UUID(session['id'])
        for i in range(8):result=await f.send(i,'interested' if i<3 else 'not_now')
        self.assertEqual(result['guided_session']['status'],'READY')
        return await guided.read(db,f.user,f.sid)

    async def test_valid_ready_read_bootstrap_and_receipt_preserve_stability_and_do_not_write(self):
        row=await self.prepare_ready();f=self.f;original=json.loads(row['result_kind']);statements=[]
        capture=lambda conn,cursor,sql,*args:statements.append(sql)
        event.listen(f.engine.sync_engine,'before_cursor_execute',capture)
        try:
            for _ in range(3):
                view=await guided.public(f.db,await guided.read(f.db,f.user,f.sid))
                self.assertTrue(view['presentable']);self.assertEqual(view['readiness']['stable_updates'],original['readiness']['stable_updates'])
            self.assertFalse(any(sql.lstrip().upper().startswith(('UPDATE','INSERT','DELETE')) for sql in statements))
        finally:event.remove(f.engine.sync_engine,'before_cursor_execute',capture)
        self.assertEqual(json.loads((await guided.read(f.db,f.user,f.sid))['result_kind']),original)

    async def test_two_still_supported_proposals_are_valid_without_a_minimum_of_three(self):
        row=await self.prepare_ready();f=self.f
        await f.db.execute(text('UPDATE content SET is_adult=true WHERE id=:id'),{'id':row['final_ids'][2]});await f.db.commit()
        view=await guided.public(f.db,await guided.read(f.db,f.user,f.sid))
        self.assertTrue(view['presentable']);self.assertEqual(view['status'],'READY');self.assertEqual(len(view['final_items']),2)

    async def test_genuine_old_policy_is_revalidated_without_resetting_confirmed_stability(self):
        row=await self.prepare_ready();f=self.f;info=guided.metadata(row)
        info['readiness']['policy_signature']=adaptive.policy_signature(guided.current_policy(),legacy=True)
        info['readiness']['policy_version']='adaptive-v1'
        await f.db.execute(text('UPDATE discovery_sessions SET result_kind=:meta WHERE id=:id'),{'meta':json.dumps(info),'id':f.sid});await f.db.commit()
        view=await guided.public(f.db,await guided.read(f.db,f.user,f.sid))
        self.assertTrue(view['presentable']);self.assertEqual(view['readiness']['policy_version'],adaptive.READINESS_VERSION)
        self.assertEqual(view['readiness']['stable_updates'],info['readiness']['stable_updates'])
        self.assertEqual((await guided.read(f.db,f.user,f.sid))['result_kind'],json.dumps(info))

    async def test_unknown_policy_cannot_supply_stability_to_ready(self):
        row=await self.prepare_ready();f=self.f;info=guided.metadata(row);info['readiness']['policy_signature']='unknown'
        await f.db.execute(text('UPDATE discovery_sessions SET result_kind=:meta WHERE id=:id'),{'meta':json.dumps(info),'id':f.sid});await f.db.commit()
        view=await guided.public(f.db,await guided.read(f.db,f.user,f.sid))
        self.assertFalse(view['presentable']);self.assertEqual(view['readiness']['stable_updates'],0)

    async def test_old_double_language_ready_is_rejected_without_rewriting_history(self):
        f=self.f;db=f.db;genre=uuid4()
        await db.execute(text("INSERT INTO genres(id,name) VALUES(:g,'Drama')"),{'g':genre})
        await db.execute(text('INSERT INTO content_genres(content_id,genre_id) SELECT id,:g FROM content'),{'g':genre})
        await db.execute(text('INSERT INTO movie_details(content_id,runtime_minutes) SELECT id,90 FROM content'))
        await db.execute(text("UPDATE content SET original_language=CASE WHEN id=ANY(:ids) THEN 'it' ELSE 'en' END"),{'ids':f.cards[::2]})
        previous=await store.state(db,f.user)
        state=await store.update(db,f.user,previous,DiscoveryIntent(languages=['it','en']).model_dump(mode='json'),[])
        await db.commit();session=await guided.start(db,f.user,state['feed_revision']);f.sid=UUID(session['id'])
        for i in range(8):await f.send(i,'interested' if i in [0,2,4] else 'not_now')
        row=await guided.read(db,f.user,f.sid);info=guided.metadata(row)
        self.assertGreaterEqual(info['readiness']['stable_updates'],2)
        info['readiness'].update(policy_version='adaptive-v1',policy_signature=adaptive.policy_signature(guided.current_policy(),legacy=True),dimensions=['language','languages'],ready=True)
        await db.execute(text("UPDATE discovery_sessions SET status='READY',result_kind=:meta WHERE id=:id"),{'meta':json.dumps(info),'id':f.sid});await db.commit()
        for _ in range(2):
            view=await guided.public(db,await guided.read(db,f.user,f.sid))
            self.assertFalse(view['presentable']);self.assertEqual(view['status'],'ACTIVE')
            self.assertEqual(view['readiness']['dimensions'],['language'])
            self.assertEqual(view['readiness']['stable_updates'],info['readiness']['stable_updates'])
        persisted=await guided.read(db,f.user,f.sid);self.assertEqual(persisted['status'],'READY')
        self.assertEqual(json.loads(persisted['result_kind']),info)
        self.assertEqual(await db.scalar(text('SELECT count(*) FROM decision_receipts')),8)

    async def test_current_positive_and_negative_judgments_are_not_chat_candidates(self):
        f=self.f
        from app.discovery.decisions import save_decision
        from app.discovery.search import candidates
        selected=sorted(f.cards,key=str)[:2]
        for content,kind in zip(selected,['watched_liked','watched_disliked']):
            await save_decision(f.db,f.user,content,kind,uuid4(),0)
        found=await candidates(f.db,'TEST',DiscoveryIntent(),user_id=f.user)
        self.assertFalse(set(map(str,selected))&{c['id'] for c in found})

    async def test_choice_refuses_obsolete_ready_without_changing_the_historical_row(self):
        row=await self.prepare_ready();f=self.f
        await f.db.execute(text('UPDATE content SET is_adult=true WHERE id=ANY(:ids)'),{'ids':row['final_ids'][:2]});await f.db.commit()
        with self.assertRaises(HTTPException) as error:await guided.finish(f.db,f.user,f.sid,row['final_ids'][2])
        self.assertEqual(error.exception.detail['code'],'result_obsolete');await f.db.rollback()
        unchanged=await guided.read(f.db,f.user,f.sid);self.assertIsNone(unchanged['chosen_content_id']);self.assertEqual(unchanged['status'],'READY')

    async def test_intent_change_fences_a_late_choice(self):
        row=await self.prepare_ready();f=self.f;state=await store.state(f.db,f.user)
        await store.update(f.db,f.user,state,DiscoveryIntent(category='tv').model_dump(mode='json'),[]);await f.db.commit()
        with self.assertRaises(HTTPException) as error:await guided.finish(f.db,f.user,f.sid,row['final_ids'][0])
        self.assertEqual(error.exception.detail['code'],'stale_feed');await f.db.rollback()
        view=await guided.public(f.db,await guided.read(f.db,f.user,f.sid))
        self.assertEqual(view['status'],'SUPERSEDED');self.assertFalse(view['presentable'])

    async def test_historical_choice_stays_readable_after_catalog_and_consumption_changes(self):
        row=await self.prepare_ready();f=self.f;choice=row['final_ids'][0]
        saved=await guided.finish(f.db,f.user,f.sid,choice);self.assertEqual(saved['status'],'CHOSEN')
        await f.db.execute(text('UPDATE content SET is_adult=true WHERE id=:id'),{'id':choice});await f.db.commit()
        from app.discovery.consumption import mark
        await mark(f.db,f.user,choice,True,uuid4())
        view=await guided.public(f.db,await guided.read(f.db,f.user,f.sid))
        self.assertEqual(view['status'],'CHOSEN');self.assertEqual(view['chosen_content_id'],str(choice))
        self.assertIn(str(choice),[c['id'] for c in view['final_items']])
        self.assertEqual((await guided.finish(f.db,f.user,f.sid,choice))['chosen_content_id'],str(choice))

    async def test_saved_unconsumed_title_is_not_excluded_from_final_ranking(self):
        row=await self.prepare_ready();f=self.f;choice=row['final_ids'][0]
        await f.db.execute(text('INSERT INTO watchlist(id,user_id,content_id,watched) VALUES(:id,:u,:c,false)'),{'id':uuid4(),'u':f.user,'c':choice});await f.db.commit()
        view=await guided.public(f.db,await guided.read(f.db,f.user,f.sid))
        self.assertTrue(view['presentable']);self.assertIn(str(choice),[c['id'] for c in view['final_items']])

    async def test_consumption_exclusions_are_owned_and_information_lookup_remains_available(self):
        f=self.f;content=min(f.cards,key=str)
        from app.discovery.consumption import mark
        from app.discovery.search import candidates,titles
        await mark(f.db,f.user,content,True,uuid4())
        mine=await candidates(f.db,'TEST',DiscoveryIntent(),user_id=f.user)
        other=await candidates(f.db,'TEST',DiscoveryIntent(),user_id=f.other)
        self.assertNotIn(str(content),[c['id'] for c in mine]);self.assertIn(str(content),[c['id'] for c in other])
        title=await f.db.scalar(text('SELECT title FROM content WHERE id=:id'),{'id':content})
        self.assertIn(str(content),[c['id'] for c in await titles(f.db,title)])

    async def test_current_discard_does_not_expire_at_24_hours_and_is_released_in_new_search(self):
        f=self.f;content=min(f.cards,key=str)
        from app.discovery.search import candidates
        from app.discovery.decisions import save_decision
        await save_decision(f.db,f.user,content,'not_now',uuid4(),0,f.sid)
        await f.db.execute(text("UPDATE swipes SET updated_at=now()-interval '25 hours' WHERE user_id=:u"),{'u':f.user});await f.db.commit()
        self.assertNotIn(str(content),[c['id'] for c in await candidates(f.db,'TEST',DiscoveryIntent(),user_id=f.user)])
        previous=await store.state(f.db,f.user)
        updated=await store.update(f.db,f.user,previous,previous['intent'],[],reset=True);await f.db.commit()
        await guided.start(f.db,f.user,updated['feed_revision'])
        self.assertIn(str(content),[c['id'] for c in await candidates(f.db,'TEST',DiscoveryIntent(),user_id=f.user)])
