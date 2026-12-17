import asyncio,os,unittest
from pathlib import Path
from uuid import uuid4
from datetime import date
from unittest.mock import patch,AsyncMock
from sqlalchemy import text
from fastapi import HTTPException
from app.models.entities import Profile,Content
from app.discovery import store,guided
from app.discovery.decisions import save_decision
from app.discovery.contracts import DiscoveryIntent


@unittest.skipUnless(os.getenv('GAAS_TEST_POSTGRES')=='1','Requires isolated PostgreSQL')
class GuidedTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        # These cases characterize the corrected previous policy. The candidate
        # has separate transaction/receipt/choice tests and held-out evaluation.
        from app.discovery.adaptive import Policy
        self._legacy_policy_patch=patch('app.discovery.guided.current_policy',return_value=Policy())
        self._legacy_policy_patch.start();self.addCleanup(self._legacy_policy_patch.stop)
        from discovery_database import fresh_database
        self.engine,self.sessions=await fresh_database();self.db=self.sessions()
        async with self.engine.connect() as conn:
            raw=await conn.get_raw_connection()
            await raw.driver_connection.execute("DO $$ BEGIN IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='anon') THEN CREATE ROLE anon; END IF; END $$")
            await raw.driver_connection.execute((Path(__file__).resolve().parents[1]/'supabase/migrations/20261117153906_guided_discovery.sql').read_text())
        self.user=uuid4();self.other=uuid4()
        self.db.add_all([Profile(id=self.user,username='TEST_GUIDED'),Profile(id=self.other,username='TEST_OTHER')])
        self.cards=[uuid4() for _ in range(20)]
        self.db.add_all([Content(id=key,type='movie',source='tmdb',external_id=str(i),title=f'TEST ONLY {i}',description='Isolated fixture',cover_url='https://example.com/test.jpg',is_adult=False,release_date=date(2000,1,1)) for i,key in enumerate(self.cards)])
        await self.db.commit();self.state=await store.state(self.db,self.user)
        self.session=await guided.start(self.db,self.user,self.state['feed_revision']);self.sid=__import__('uuid').UUID(self.session['id'])

    async def asyncTearDown(self):
        self._legacy_policy_patch.stop()
        await self.db.close();await self.engine.dispose()

    async def send(self,index,kind='interested',request=None):
        return await save_decision(self.db,self.user,self.cards[index],kind,request or uuid4(),0,self.sid)

    async def test_ordinary_decision_batches_checks_and_preserves_receipt_replay(self):
        from sqlalchemy import event
        statements=[]
        def capture(conn,cursor,statement,parameters,context,executemany):
            statements.append(statement)
        event.listen(self.engine.sync_engine,'before_cursor_execute',capture)
        try:
            request=uuid4();first=await self.send(0,request=request)
            checks=[sql for sql in statements if 'AS request_content' in sql]
            self.assertEqual(len(checks),1)
            self.assertIn('AS super_used',checks[0]);self.assertIn('AS vault_exists',checks[0])
            self.assertTrue(first['interaction_saved']);self.assertFalse(first['duplicate'])
            repeated=await self.send(0,request=request)
            self.assertTrue(repeated['duplicate'])
            count=await self.db.scalar(text('SELECT count(*) FROM decision_receipts WHERE user_id=:u AND request_id=:r'),{'u':self.user,'r':request})
            self.assertEqual(count,1)
        finally:event.remove(self.engine.sync_engine,'before_cursor_execute',capture)

    async def test_batched_catalog_preserves_cards_relations_filters_and_empty_ids(self):
        from app.discovery.catalog import CATALOG_SELECT,catalog_cards,serialize_rows
        from app.models.entities import Genre,Tag,ContentGenre,ContentTag
        genres=[Genre(id=uuid4(),name=name) for name in ['Drama','Comedy']]
        tags=[Tag(id=uuid4(),name=name) for name in ['journey','friendship']]
        self.db.add_all(genres+tags);await self.db.flush()
        self.db.add_all([ContentGenre(content_id=self.cards[0],genre_id=g.id) for g in genres]+[ContentTag(content_id=self.cards[0],tag_id=t.id) for t in tags])
        await self.db.execute(text('INSERT INTO movie_details(content_id,runtime_minutes) VALUES(:id,90)'),{'id':self.cards[0]})
        provider=uuid4()
        await self.db.execute(text("INSERT INTO providers(id,name,tmdb_id,logo_url) VALUES(:id,'TEST PROVIDER',999,'https://example.com/provider.png')"),{'id':provider})
        await self.db.execute(text("INSERT INTO content_providers(content_id,provider_id,availability_type,region_code,checked_at,data_source) VALUES(:c,:p,'flatrate','IT',now(),'tmdb/justwatch')"),{'c':self.cards[0],'p':provider})
        await self.db.commit()
        for intent in [DiscoveryIntent(),DiscoveryIntent(max_minutes=100),DiscoveryIntent(category='tv'),DiscoveryIntent(platform_required=True,platform_ids=[str(provider)],availability_modes=['flatrate'])]:
            params={'types':['tv','series'] if intent.category=='tv' else ['movie']}
            where=' WHERE c.type=ANY(:types)'
            if intent.max_minutes:where+=' AND m.runtime_minutes<=:minutes';params['minutes']=intent.max_minutes
            old=serialize_rows((await self.db.execute(text(CATALOG_SELECT+where+' ORDER BY c.id LIMIT 10000'),params)).mappings().all())
            actual=await catalog_cards(self.db,intent=intent)
            self.assertEqual([c for _,c in actual],[c for _,c in old])
            if old:
                available=next((card for _,card in actual if card['id']==str(self.cards[0])),None)
                if available:
                    self.assertEqual(available['availability'][0]['logo_url'],'https://example.com/provider.png')
            from app.discovery.catalog import ranking_cards
            from app.discovery.ranking import hard_match
            from app.discovery.adaptive import rank,readiness
            from app.discovery.contracts import DurablePreferences
            settings=__import__('app.config.settings',fromlist=['get_settings']).get_settings()
            eligible=lambda cards:[c for c in cards if c.get('image_url') and hard_match(c,intent,settings.discovery_region,settings.discovery_availability_max_days)]
            full=eligible([c for _,c in old]);light=eligible(await ranking_cards(self.db,intent=intent))
            ds=[{'content_id':self.cards[0],'decision_kind':'interested'}]
            a=rank(full,DurablePreferences(),{},intent,ds,'test');b=rank(light,DurablePreferences(),{},intent,ds,'test')
            self.assertEqual([(c['id'],c['affinity']) for c in a],[(c['id'],c['affinity']) for c in b])
            self.assertEqual(readiness(ds,full,a,intent),readiness(ds,light,b,intent))
        self.assertEqual(await catalog_cards(self.db,[]),[])
        self.assertEqual(len(await catalog_cards(self.db,[self.cards[0]])),1)

    async def test_ten_without_two_dimensions_do_not_force_a_match_and_persist_the_evidence(self):
        for i in range(10):result=await self.send(i,'interested' if i<3 else 'not_now')
        final=result['guided_session'];self.assertEqual(final['status'],'ACTIVE');self.assertEqual(final['decision_count'],10)
        self.assertEqual(final['final_items'],[]);self.assertFalse(final['readiness']['ready'])
        async with self.sessions() as db:
            restored=await guided.public(db,await guided.read(db,self.user,self.sid))
            self.assertEqual(restored,final)

    async def test_session_route_recovers_real_session_for_an_enabled_category(self):
        from app.api.routes.sessions import create_session,Start
        result=await create_session(Start(category='movie',feed_revision=self.state['feed_revision']),Profile(id=self.user),self.db)
        self.assertEqual(result['id'],str(self.sid));self.assertEqual(result['category'],'movie')

    async def test_vault_groups_owned_match_history_and_removes_all_repeats_of_the_title(self):
        from app.api.routes.favorites import match_history,hide_match
        owner,other=Profile(id=self.user),Profile(id=self.other)
        archived,repeated,other_year,never_ready=uuid4(),uuid4(),uuid4(),uuid4()
        await self.db.execute(text("UPDATE content SET title='TEST ONLY 0' WHERE id=:content"),{'content':self.cards[1]})
        await self.db.execute(text("UPDATE content SET title='TEST ONLY 0',release_date=DATE '2001-01-01' WHERE id=:content"),{'content':self.cards[2]})
        await self.db.execute(text("""UPDATE discovery_sessions SET status='CHOSEN',
          chosen_content_id=:content,final_ids=ARRAY[:content]::uuid[] WHERE id=:sid"""),{'sid':self.sid,'content':self.cards[0]})
        for sid,index,ready in [(archived,1,True),(repeated,0,True),(other_year,2,True),(never_ready,3,False)]:
            await self.db.execute(text("""INSERT INTO discovery_sessions(id,user_id,category,feed_revision,
              intent,status,final_ids,result_kind) VALUES(:id,:user,'movie',1,'{}','SUPERSEDED',
              ARRAY[:content]::uuid[],:result)"""),{'id':sid,'user':self.user,'content':self.cards[index],
                'result':'{"readiness":{"ready":'+str(ready).lower()+'}}'})
        await self.db.commit()
        rows={r['match_session_id']:r for r in await match_history(owner,self.db)}
        self.assertEqual(set(rows),{str(self.sid),str(other_year)})
        self.assertTrue(rows[str(self.sid)]['match_chosen'])
        self.assertFalse(rows[str(other_year)]['match_chosen'])
        self.assertEqual(await match_history(other,self.db),[])
        with self.assertRaises(HTTPException) as error:
            await hide_match(archived,other,self.db)
        self.assertEqual(error.exception.status_code,404)
        await self.db.rollback()
        for _ in range(2):
            self.assertEqual(await hide_match(self.sid,owner,self.db),{'ok':True})
        async with self.sessions() as db:
            self.assertEqual([r['match_session_id'] for r in await match_history(owner,db)],[str(other_year)])
            self.assertEqual((await guided.read(db,self.user,self.sid))['chosen_content_id'],self.cards[0])
            self.assertEqual(await db.scalar(text("SELECT count(*) FROM decision_receipts WHERE decision_kind='vault_hidden_match' AND user_id=:user"),{'user':self.user}),3)

    async def test_vault_remove_watched_clears_the_rating_and_preserves_receipts_and_other_owner(self):
        from app.api.routes.favorites import favorites,remove_watched
        from app.discovery.consumption import consumed_sql,mark
        from app.discovery.signals import profile_summary
        owner,other=Profile(id=self.user),Profile(id=self.other)
        genre=uuid4()
        await self.db.execute(text("INSERT INTO genres(id,name) VALUES(:id,'Drama')"),{'id':genre})
        await self.db.execute(text("INSERT INTO content_genres(content_id,genre_id) VALUES(:content,:genre)"),
            {'content':self.cards[0],'genre':genre})
        await mark(self.db,self.user,self.cards[0],True,uuid4())
        rating_request=uuid4()
        await self.send(0,'watched_liked',rating_request)
        await save_decision(self.db,self.other,self.cards[0],'watched_disliked',uuid4(),0)
        await self.db.execute(text("""INSERT INTO watchlist(id,user_id,content_id,watched)
          VALUES(gen_random_uuid(),:user,:content,true)"""),{'user':self.user,'content':self.cards[0]})
        await self.db.commit()
        before=await profile_summary(self.db,self.user)
        self.assertEqual(before['activity']['watched_liked'],1)
        self.assertTrue(before['derived_taste']['genre_weights'])
        result=await remove_watched(self.cards[0],owner,self.db)
        self.assertTrue(result['removed_from_vault'])
        self.assertTrue(result['judgment_removed'])
        self.assertTrue(result['taste_updated'])
        self.assertFalse(result['consumed'])
        duplicate=await remove_watched(self.cards[0],owner,self.db)
        self.assertEqual(duplicate['request_id'],result['request_id'])
        self.assertTrue(duplicate['duplicate'])
        with self.assertRaises(HTTPException) as error:
            await remove_watched(self.cards[1],other,self.db)
        self.assertEqual(error.exception.status_code,404)
        await self.db.rollback()
        async with self.sessions() as db:
            self.assertEqual(await favorites(owner,db),[])
            self.assertEqual((await favorites(other,db))[0]['decision_kind'],'watched_disliked')
            profile=await profile_summary(db,self.user)
            self.assertEqual(profile['activity']['watched_liked'],0)
            self.assertEqual(profile['derived_taste']['genre_weights'],{})
            self.assertEqual(profile['decisions'],[])
            self.assertGreater(profile['search']['feed_revision'],before['search']['feed_revision'])
            self.assertFalse(await db.scalar(text('SELECT EXISTS(SELECT 1 FROM ('+consumed_sql(legacy=False)+') consumed)'),{'user':self.user}))
            self.assertEqual(await db.scalar(text('SELECT count(*) FROM discovery_session_decisions WHERE user_id=:user'),{'user':self.user}),0)
            self.assertEqual(await db.scalar(text('SELECT count(*) FROM decision_receipts WHERE request_id=:request'),{'request':rating_request}),1)
            replay=await save_decision(db,self.user,self.cards[0],'watched_liked',rating_request,0,self.sid)
            self.assertTrue(replay['duplicate'])
            self.assertEqual(await favorites(owner,db),[])

    async def test_vault_remove_unrated_viewing_leaves_the_independent_interest(self):
        from app.api.routes.favorites import favorites,remove_watched
        from app.discovery.consumption import mark
        owner=Profile(id=self.user)
        await self.send(0,'interested')
        await mark(self.db,self.user,self.cards[0],True,uuid4())
        result=await remove_watched(self.cards[0],owner,self.db)
        self.assertFalse(result['judgment_removed'])
        self.assertFalse(result['taste_updated'])
        self.assertEqual(await favorites(owner,self.db),[])
        params={'user':self.user,'content':self.cards[0]}
        for table in ('swipes','discovery_session_decisions'):
            self.assertEqual(await self.db.scalar(text('SELECT decision_kind FROM '+table+' WHERE user_id=:user AND content_id=:content'),params),'interested')

    async def test_bootstrap_session_is_owned_revision_scoped_and_read_only(self):
        await self.send(0)
        expected=await guided.public(self.db,await guided.read(self.db,self.user,self.sid))
        restored=await guided.current_public(self.db,self.user,self.state['feed_revision'])
        self.assertEqual(restored,expected)
        self.assertIsNone(await guided.current_public(self.db,self.other,self.state['feed_revision']))
        self.assertIsNone(await guided.current_public(self.db,self.user,self.state['feed_revision']-1))
        result=await __import__('app.api.routes.discovery',fromlist=['bootstrap']).bootstrap(self.user,self.db)
        self.assertEqual(result['guided_session'],expected)

    async def test_restoring_current_session_avoids_write_locks_and_rejects_stale_revision(self):
        from sqlalchemy import event
        statements=[]
        def capture(conn,cursor,statement,parameters,context,executemany):statements.append(statement)
        event.listen(self.engine.sync_engine,'before_cursor_execute',capture)
        try:
            restored=await guided.start(self.db,self.user,self.state['feed_revision'])
            self.assertEqual(restored['id'],str(self.sid))
            self.assertFalse(any('FOR UPDATE' in sql.upper() for sql in statements))
            with self.assertRaises(HTTPException) as error:
                await guided.start(self.db,self.user,self.state['feed_revision']-1)
            self.assertEqual(error.exception.detail['code'],'stale_feed')
            await self.db.rollback()
        finally:event.remove(self.engine.sync_engine,'before_cursor_execute',capture)

    async def test_card_delivery_never_changes_conversation_version_or_feed_revision(self):
        previous=await store.state(self.db,self.user)
        await store.page(self.db,self.user,previous['feed_revision'])
        after=await store.state(self.db,self.user)
        self.assertEqual(after['version'],previous['version']);self.assertEqual(after['feed_revision'],previous['feed_revision'])

    async def test_batched_feed_has_the_same_stable_ids_and_ignores_other_users_decisions(self):
        from app.discovery.feed_page import page
        previous=await store.state(self.db,self.user)
        legacy=await store.page(self.db,self.user,previous['feed_revision'],limit=7)
        actual=await page(self.db,self.user,previous['feed_revision'],limit=7)
        self.assertEqual([c['id'] for c in actual['items']],[c['id'] for c in legacy['items']]);self.assertEqual(actual['next_offset'],legacy['next_offset'])
        await save_decision(self.db,self.other,self.cards[0],'not_now',uuid4(),0)
        ids=[];offset=0
        while offset is not None:
            result=await page(self.db,self.user,previous['feed_revision'],offset,7);ids.extend(c['id'] for c in result['items']);offset=result['next_offset']
        self.assertEqual(len(set(ids)),20);self.assertIn(str(self.cards[0]),ids)
        with self.assertRaises(HTTPException) as err:await page(self.db,uuid4(),previous['feed_revision'])
        self.assertEqual(err.exception.status_code,404)

    async def test_bootstrap_returns_owned_state_page_and_current_quota(self):
        from app.api.routes.discovery import bootstrap
        await self.send(0,'superlike')
        result=await bootstrap(self.user,self.db)
        self.assertEqual(result['state'],store.public_state(await store.state(self.db,self.user)))
        self.assertEqual(result['config']['remaining_super_likes'],1)
        self.assertNotIn(str(self.cards[0]),[c['id'] for c in result['page']['items']])
        self.assertEqual(result['page']['revision'],result['state']['feed_revision'])
        first=await bootstrap(self.other,self.db)
        self.assertEqual(first['state']['conversation'],[])
        self.assertEqual(first['config']['remaining_super_likes'],2)
        self.assertIn(str(self.cards[0]),[c['id'] for c in first['page']['items']])
        with self.assertRaises(HTTPException) as err:await bootstrap(uuid4(),self.db)
        self.assertEqual(err.exception.status_code,404)

    async def test_response_loss_and_concurrent_retry_have_one_vault_and_one_session_effect(self):
        request=uuid4()
        async def send():
            async with self.sessions() as db:return await save_decision(db,self.user,self.cards[0],'superlike',request,0,self.sid)
        results=await asyncio.gather(send(),send())
        self.assertEqual(sum(r['duplicate'] for r in results),1)
        replay=await send();self.assertTrue(replay['duplicate']);self.assertEqual(replay['guided_session']['decision_count'],1)
        for table in ['swipes','watchlist','discovery_session_decisions','decision_receipts']:
            self.assertEqual(await self.db.scalar(text('SELECT count(*) FROM '+table)),1)

    async def test_receipt_survives_a_later_changed_decision_without_reapplying_old_effect(self):
        request=uuid4();await self.send(0,request=request)
        await save_decision(self.db,self.user,self.cards[0],'watched_disliked',uuid4(),1,self.sid)
        replay=await self.send(0,request=request);self.assertTrue(replay['duplicate'])
        self.assertEqual(await self.db.scalar(text('SELECT decision_kind FROM swipes')),'watched_disliked')
        self.assertEqual(replay['guided_session']['decision_count'],1)

    async def test_failure_before_commit_rolls_back_decision_vault_session_and_receipt(self):
        with patch('app.discovery.guided.attach',AsyncMock(side_effect=RuntimeError('TEST_ONLY_FAILURE'))):
            with self.assertRaises(RuntimeError):await self.send(0,'superlike')
        await self.db.rollback()
        for table in ['swipes','watchlist','discovery_session_decisions','decision_receipts']:
            self.assertEqual(await self.db.scalar(text('SELECT count(*) FROM '+table)),0)

    async def test_early_choice_persists_without_manufacturing_a_like(self):
        result=await guided.finish(self.db,self.user,self.sid,self.cards[0])
        self.assertEqual(result['status'],'CHOSEN');self.assertEqual(result['chosen_content_id'],str(self.cards[0]))
        self.assertEqual(await self.db.scalar(text('SELECT count(*) FROM swipes')),0)
        again=await guided.finish(self.db,self.user,self.sid);self.assertEqual(again,result)

    async def test_two_interests_do_not_bypass_the_minimum_evidence_policy(self):
        await self.send(0);await self.send(1)
        result=await guided.finish(self.db,self.user,self.sid)
        self.assertEqual(result['final_items'],[]);self.assertEqual(result['status'],'ACTIVE')

    async def test_ten_negative_decisions_ask_a_discriminating_question_instead_of_forcing_match(self):
        for i in range(10):result=await self.send(i,'not_now')
        final=result['guided_session'];self.assertFalse(final['readiness']['ready']);self.assertTrue(final['readiness']['question'])
        self.assertEqual(len(final['final_items']),0);self.assertFalse({c['id'] for c in final['final_items']}&{str(c) for c in self.cards[:10]})

    async def test_changed_catalog_metadata_is_rejected_before_any_decision_effect(self):
        before=await self.db.scalar(text('SELECT updated_at FROM content WHERE id=:id'),{'id':self.cards[0]})
        await self.db.execute(text("UPDATE content SET title='TEST UPDATED TITLE',updated_at=now()+interval '1 second' WHERE id=:id"),{'id':self.cards[0]});await self.db.commit()
        with self.assertRaises(HTTPException) as err:
            await save_decision(self.db,self.user,self.cards[0],'interested',uuid4(),0,self.sid,before)
        self.assertEqual(err.exception.detail['code'],'catalog_changed');await self.db.rollback()
        self.assertEqual(await self.db.scalar(text('SELECT count(*) FROM swipes')),0)
        self.assertEqual(await self.db.scalar(text('SELECT count(*) FROM decision_receipts')),0)

    async def test_session_ownership_and_request_meaning_are_enforced(self):
        request=uuid4();await self.send(0,request=request)
        with self.assertRaises(HTTPException) as err:await guided.read(self.db,self.other,self.sid)
        self.assertEqual(err.exception.status_code,404)
        with self.assertRaises(HTTPException) as err:await self.send(1,request=request)
        self.assertEqual(err.exception.status_code,409)

    async def test_old_pending_decisions_cannot_count_in_new_session(self):
        updated=await store.update(self.db,self.user,await store.state(self.db,self.user),DiscoveryIntent().model_dump(mode='json'),[],reset=True)
        await self.db.commit();new=await guided.start(self.db,self.user,updated['feed_revision'])
        await self.send(0)
        row=await guided.public(self.db,await guided.read(self.db,self.user,__import__('uuid').UUID(new['id'])))
        self.assertEqual(row['decision_count'],0)

    async def test_final_read_excludes_a_future_category_even_in_an_invalid_stored_list(self):
        await self.send(0)
        result=await guided.finish(self.db,self.user,self.sid,self.cards[0]);self.assertEqual(result['final_items'][0]['id'],str(self.cards[0]))
        await self.db.execute(text('UPDATE discovery_sessions SET final_ids=:ids WHERE id=:id'),{'ids':[self.cards[0]],'id':self.sid});await self.db.commit()
        await self.db.execute(text("UPDATE content SET type='book' WHERE id=:id"),{'id':self.cards[0]});await self.db.commit()
        result=await guided.public(self.db,await guided.read(self.db,self.user,self.sid));self.assertEqual(result['final_items'],[])

    async def test_receipt_quota_is_current_not_the_value_at_the_original_commit(self):
        request=uuid4();await self.send(0,'superlike',request);await self.send(1,'superlike')
        result=await self.send(0,'superlike',request);self.assertEqual(result['remaining_super_likes'],0)

    async def test_rls_hides_receipts_and_authenticated_cannot_forge_them(self):
        from sqlalchemy.exc import DBAPIError
        await self.send(0)
        async with self.engine.begin() as conn:
            await conn.execute(text('SET LOCAL ROLE authenticated'))
            await conn.execute(text("SELECT set_config('request.jwt.claim.sub',:id,true)"),{'id':str(self.other)})
            self.assertEqual(await conn.scalar(text('SELECT count(*) FROM decision_receipts')),0)
            await conn.execute(text("SELECT set_config('request.jwt.claim.sub',:id,true)"),{'id':str(self.user)})
            self.assertEqual(await conn.scalar(text('SELECT count(*) FROM decision_receipts')),1)
        with self.assertRaises(DBAPIError):
            async with self.engine.begin() as conn:
                await conn.execute(text('SET LOCAL ROLE authenticated'))
                await conn.execute(text("INSERT INTO discovery_sessions(id,user_id,category,feed_revision,intent) VALUES(:id,:user,'movie',0,'{}')"),{'id':uuid4(),'user':self.user})

    async def test_rollback_refuses_to_remove_a_persisted_session(self):
        from sqlalchemy.exc import DBAPIError
        async with self.engine.connect() as conn:
            raw=await conn.get_raw_connection()
            with self.assertRaises(Exception):await raw.driver_connection.execute((Path(__file__).resolve().parents[1]/'supabase/rollback/20261117153906_guided_discovery.sql').read_text())
            await raw.driver_connection.execute('ROLLBACK')
        self.assertEqual(await self.db.scalar(text('SELECT count(*) FROM discovery_sessions')),1)
