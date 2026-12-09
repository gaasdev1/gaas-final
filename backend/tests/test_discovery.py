import os,unittest
from datetime import date,datetime,timezone,timedelta
from uuid import UUID, uuid4
from unittest.mock import AsyncMock,patch
from sqlalchemy import text
from sqlalchemy.exc import IntegrityError
from app.models.entities import Profile,Content,UserPreference
from app.discovery.contracts import DiscoveryIntent,ChatOperation
from app.discovery.ranking import hard_match
from app.discovery import store


class DiscoveryRules(unittest.TestCase):
    def card(self):
        return {'id':str(uuid4()),'content_type':'movie','is_adult':False,'release_date':'2020-01-01','genres':['Commedia'],
          'runtime_minutes':85,'release_year':2020,'language':'it','availability':[]}

    def test_hard_platform_duration_and_exclusions_never_relax(self):
        card=self.card(); provider=uuid4()
        intent=DiscoveryIntent(platform_ids=[provider],platform_required=True,max_minutes=90,exclude_genres=['Romance'])
        self.assertFalse(hard_match(card,intent,'IT',14))
        card['availability']=[{'provider_id':str(provider),'region':'IT','mode':'rent','source':'tmdb/justwatch','checked_at':datetime.now(timezone.utc)}]
        self.assertFalse(hard_match(card,intent,'IT',14))
        card['availability'][0]['mode']='flatrate';self.assertTrue(hard_match(card,intent,'IT',14))
        card['runtime_minutes']=None;self.assertFalse(hard_match(card,intent,'IT',14))
        card['runtime_minutes']=85;card['genres'].append('Romance');self.assertFalse(hard_match(card,intent,'IT',14))

    def test_tv_time_is_episode_time_and_stale_availability_is_unknown(self):
        card=self.card();card['content_type']='tv';card['runtime_minutes']=70;card['episode_runtime_minutes']=25
        self.assertTrue(hard_match(card,DiscoveryIntent(category='tv',max_minutes=30),'IT',14))
        card['episode_runtime_minutes']=None;self.assertFalse(hard_match(card,DiscoveryIntent(category='tv',max_minutes=30),'IT',14))

    def test_inactive_catalog_cards_require_explicit_owned_ids(self):
        from app.discovery.catalog import catalog_query
        content_id=uuid4()
        query,params=catalog_query([content_id],include_inactive=True)
        self.assertIn('WHERE TRUE AND c.id=ANY(:ids)',query)
        self.assertEqual(params['ids'],[content_id])
        self.assertNotIn('types',params)
        with self.assertRaises(ValueError):
            catalog_query(include_inactive=True)

    def test_informational_model_output_cannot_change_intent_or_execute_extra_fields(self):
        from pydantic import ValidationError
        with self.assertRaises(ValidationError):ChatOperation(operation='inform',assistant_message='Risposta',intent=DiscoveryIntent())
        with self.assertRaises(ValidationError):ChatOperation(operation='inform',assistant_message='Risposta',sql='DROP TABLE content')


class DiscoveryCandidateTests(unittest.IsolatedAsyncioTestCase):
    async def test_rating_refresh_keeps_seen_unacted_cards(self):
        from types import SimpleNamespace
        from app.discovery.contracts import DurablePreferences
        passed,unacted,unseen=map(str,(uuid4(),uuid4(),uuid4()))
        cards=[{'id':key,'title':key,'image_url':'https://example.com/test.jpg'} for key in (passed,unacted,unseen)]
        ordered=[]
        def rank(entries,*args):
            ordered.extend(card['id'] for _,card in entries)
            return ordered
        with patch('app.discovery.store.get_settings',return_value=SimpleNamespace(discovery_region='IT',discovery_availability_max_days=14)), \
             patch('app.discovery.store.preferences',new=AsyncMock(return_value=DurablePreferences())), \
             patch('app.discovery.store.vocabulary',new=AsyncMock(return_value={'genres':[]})), \
             patch('app.discovery.store.ranking_cards',new=AsyncMock(return_value=cards)), \
             patch('app.discovery.store.decision_status',new=AsyncMock(return_value={passed:{'excluded':True}})) as statuses, \
             patch('app.discovery.store.hard_match',return_value=True), \
             patch('app.discovery.store.order_candidates',side_effect=rank), \
             patch('app.discovery.signals.declared_weights',return_value={}), \
             patch('app.discovery.signals.derived_weights',new=AsyncMock(return_value={})):
            result=await store.candidate_order(object(),uuid4(),DiscoveryIntent(),uuid4(),[passed,unacted],include_current_search_decisions=True)
        statuses.assert_awaited_once()
        self.assertTrue(statuses.await_args.kwargs['include_current_search'])
        self.assertEqual(set(result),{unacted,unseen})

    async def test_auto_genre_expansion_keeps_other_filters_and_current_search_exclusions(self):
        from types import SimpleNamespace
        from app.api.routes.discovery import intent as update_intent
        from app.discovery.contracts import DurablePreferences,IntentUpdate
        user=SimpleNamespace(id=uuid4());db=SimpleNamespace(commit=AsyncMock())
        previous_intent=DiscoveryIntent(category='tv',genres=['Animazione','Commedia'],exclude_genres=['Horror'],max_minutes=45).model_dump(mode='json')
        next_intent=DiscoveryIntent(category='tv',exclude_genres=['Horror'],max_minutes=45).model_dump(mode='json')
        previous={'intent':previous_intent,'conversation':[],'version':4,'feed_revision':7}
        updated={**previous,'intent':next_intent,'version':5,'feed_revision':8}
        with patch('app.api.routes.discovery.store.state',new=AsyncMock(return_value=previous)), \
             patch('app.api.routes.discovery.store.preferences',new=AsyncMock(return_value=DurablePreferences())), \
             patch('app.api.routes.discovery.store.update',new=AsyncMock(return_value=updated)) as update:
            result=await update_intent(IntentUpdate(version=4,intent=DiscoveryIntent.model_validate(next_intent),auto_expand_genres=True),user,db)
        written=DiscoveryIntent.model_validate(update.await_args.args[3])
        self.assertEqual(written.genres,[])
        self.assertEqual(written.exclude_genres,['Horror'])
        self.assertEqual(written.max_minutes,45)
        self.assertTrue(update.await_args.kwargs['include_current_search_decisions'])
        self.assertEqual(result['operation'],'auto_expand_genres')
        db.commit.assert_awaited_once()


@unittest.skipUnless(os.getenv('GAAS_TEST_POSTGRES')=='1','Requires isolated PostgreSQL on 127.0.0.1:55432')
class DiscoveryDatabaseTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        from discovery_database import fresh_database
        self.engine,self.sessions=await fresh_database(seed_existing=self._testMethodName.startswith('test_migration'));self.db=self.sessions()
        self.user=Profile(id=uuid4(),username='TEST_ONLY',onboarding_completed=True)
        self.other=Profile(id=uuid4(),username='TEST_ONLY_OTHER',onboarding_completed=True)
        self.db.add_all([self.user,self.other]);await self.db.commit()

    async def asyncTearDown(self):
        await self.db.close();await self.engine.dispose()

    async def populate(self,category,total):
        for i in range(total):
            self.db.add(Content(id=uuid4(),type=category,source='tmdb',external_id=str(i),title=f'TEST ONLY {category} {i}',
              description='Synthetic fixture confined to local tests',cover_url='https://example.com/test.jpg',release_date=date(2020,1,1),is_adult=False,
              average_rating=7,popularity_score=i%30))
        await self.db.commit()

    async def test_content_translation_columns_match_schema_types_and_nullability(self):
        rows=(await self.db.execute(text("""
            SELECT column_name,data_type,is_nullable,column_default
            FROM information_schema.columns
            WHERE table_schema='public' AND table_name='content'
              AND column_name IN ('title_language','description_language','translation_status','translated_at')
        """))).all()
        columns={row.column_name:row for row in rows}

        self.assertEqual(set(columns),{'title_language','description_language','translation_status','translated_at'})
        for name in ('title_language','description_language'):
            self.assertEqual(columns[name].data_type,'character varying')
            self.assertEqual(columns[name].is_nullable,'YES')
        self.assertEqual(columns['translation_status'].data_type,'character varying')
        self.assertEqual(columns['translation_status'].is_nullable,'NO')
        self.assertEqual(columns['translated_at'].data_type,'timestamp with time zone')
        self.assertEqual(columns['translated_at'].is_nullable,'YES')
        self.assertIn('unknown',columns['translation_status'].column_default)

    async def test_content_translation_languages_are_independent_and_nullable(self):
        title_only=Content(type='movie',source='tmdb',external_id='LANG_TITLE_ONLY',title='TEST title only',
                           title_language='it-IT',description_language=None)
        description_only=Content(type='movie',source='tmdb',external_id='LANG_DESCRIPTION_ONLY',title='TEST description only',
                                 title_language=None,description_language='en-US')
        neither=Content(type='movie',source='tmdb',external_id='LANG_NEITHER',title='TEST neither',
                        title_language=None,description_language=None)
        self.db.add_all([title_only,description_only,neither])
        await self.db.commit()

        rows=(await self.db.execute(text("""
            SELECT external_id,title_language,description_language,translation_status
            FROM content WHERE external_id LIKE 'LANG_%'
        """))).all()
        actual={row.external_id:(row.title_language,row.description_language,row.translation_status) for row in rows}
        self.assertEqual(actual['LANG_TITLE_ONLY'],('it-IT',None,'unknown'))
        self.assertEqual(actual['LANG_DESCRIPTION_ONLY'],(None,'en-US','unknown'))
        self.assertEqual(actual['LANG_NEITHER'],(None,None,'unknown'))

        database_default_id=uuid4()
        await self.db.execute(text("""
            INSERT INTO content(id,type,source,external_id,title)
            VALUES(:id,'movie','tmdb','LANG_DATABASE_DEFAULT','TEST database default')
        """),{'id':database_default_id})
        self.assertEqual(
            await self.db.scalar(text("SELECT translation_status FROM content WHERE id=:id"),{'id':database_default_id}),
            'unknown',
        )

    async def test_new_content_rejects_null_translation_status(self):
        with self.assertRaises(IntegrityError):
            await self.db.execute(text("""
                INSERT INTO content(type,source,external_id,title,translation_status)
                VALUES('movie','tmdb','LANG_NULL_STATUS','TEST null status',NULL)
            """))
        await self.db.rollback()

    async def test_content_translation_metadata_survives_other_field_updates_and_all_statuses(self):
        content=Content(
            type='movie',
            source='tmdb',
            external_id='LANG_UPDATE',
            title='TEST original title',
            title_language='it-IT',
            description_language='en-US',
            translation_status='completed',
            translated_at=datetime(2026,1,2,tzinfo=timezone.utc),
        )
        self.db.add(content)
        await self.db.commit()
        await self.db.execute(text("UPDATE content SET title='TEST changed title' WHERE id=:id"),{'id':content.id})
        values=await self.db.execute(text("""
            SELECT title_language,description_language,translation_status,translated_at
            FROM content WHERE id=:id
        """),{'id':content.id})
        preserved=values.one()
        self.assertEqual(preserved.title_language,'it-IT')
        self.assertEqual(preserved.description_language,'en-US')
        self.assertEqual(preserved.translation_status,'completed')
        self.assertEqual(preserved.translated_at,datetime(2026,1,2,tzinfo=timezone.utc))

        for status in ('unknown','not_needed','pending','in_progress','completed','failed'):
            with self.subTest(status=status):
                await self.db.execute(text("UPDATE content SET translation_status=:status WHERE id=:id"),
                                      {'status':status,'id':content.id})
                actual=await self.db.scalar(text("SELECT translation_status FROM content WHERE id=:id"),{'id':content.id})
                self.assertEqual(actual,status)
        await self.db.commit()

    async def test_translation_migration_is_idempotent_and_preserves_existing_values(self):
        from pathlib import Path
        content=Content(type='movie',source='tmdb',external_id='LANG_MIGRATION',title='TEST migration',
                        title_language='it-IT',description_language='en-US',translation_status='pending')
        self.db.add(content)
        await self.db.commit()
        migration=(Path(__file__).resolve().parents[1]/'supabase/migrations/20261202141207_content_translation_metadata.sql').read_text()
        schema_before=(await self.db.execute(text("""
            SELECT column_name,data_type,is_nullable,column_default
            FROM information_schema.columns
            WHERE table_schema='public' AND table_name='content'
              AND column_name IN ('title_language','description_language','translation_status','translated_at')
            ORDER BY column_name
        """))).all()
        async with self.engine.connect() as conn:
            raw=await conn.get_raw_connection()
            await raw.driver_connection.execute(migration)
        schema_after=(await self.db.execute(text("""
            SELECT column_name,data_type,is_nullable,column_default
            FROM information_schema.columns
            WHERE table_schema='public' AND table_name='content'
              AND column_name IN ('title_language','description_language','translation_status','translated_at')
            ORDER BY column_name
        """))).all()
        self.assertEqual(schema_after,schema_before)
        row=(await self.db.execute(text("""
            SELECT title_language,description_language,translation_status
            FROM content WHERE id=:id
        """),{'id':content.id})).one()
        self.assertEqual((row.title_language,row.description_language,row.translation_status),
                         ('it-IT','en-US','pending'))

    async def test_translation_migration_adds_columns_to_legacy_content_table(self):
        from pathlib import Path
        await self.db.execute(text("""
            ALTER TABLE content
                DROP COLUMN title_language,
                DROP COLUMN description_language,
                DROP COLUMN translation_status,
                DROP COLUMN translated_at
        """))
        await self.db.commit()
        migration=(Path(__file__).resolve().parents[1]/'supabase/migrations/20261202141207_content_translation_metadata.sql').read_text()
        async with self.engine.connect() as conn:
            raw=await conn.get_raw_connection()
            await raw.driver_connection.execute(migration)
        columns=(await self.db.execute(text("""
            SELECT column_name,data_type,is_nullable,column_default
            FROM information_schema.columns
            WHERE table_schema='public' AND table_name='content'
              AND column_name IN ('title_language','description_language','translation_status','translated_at')
        """))).all()
        self.assertEqual(
            {row.column_name for row in columns},
            {'title_language','description_language','translation_status','translated_at'},
        )
        actual={row.column_name:row for row in columns}
        for name in ('title_language','description_language'):
            self.assertEqual(actual[name].data_type,'character varying')
            self.assertEqual(actual[name].is_nullable,'YES')
        self.assertEqual(actual['translation_status'].data_type,'character varying')
        self.assertEqual(actual['translation_status'].is_nullable,'NO')
        self.assertIn('unknown',actual['translation_status'].column_default)
        self.assertEqual(actual['translated_at'].data_type,'timestamp with time zone')
        self.assertEqual(actual['translated_at'].is_nullable,'YES')

    async def test_migration_allows_same_provider_id_for_film_and_tv_and_preserves_ids(self):
        await self.populate('movie',1);await self.populate('series',1)
        rows=(await self.db.execute(text("SELECT id,type FROM content WHERE external_id='0'"))).all()
        self.assertEqual(len(rows),2);self.assertNotEqual(rows[0].id,rows[1].id)
        preserved=await self.db.scalar(text("SELECT count(*) FROM swipes s JOIN watchlist w USING(user_id,content_id) WHERE s.content_id='00000000-0000-4000-8000-000000000078'"))
        self.assertEqual(preserved,1)

    async def test_migration_rollback_refuses_to_drop_colliding_catalog_data(self):
        from pathlib import Path
        await self.populate('movie',1);await self.populate('series',1)
        sql=(Path(__file__).resolve().parents[1]/'supabase/rollback/20261117103717_catalog_constraint.sql').read_text()
        async with self.engine.connect() as conn:
            raw=await conn.get_raw_connection()
            with self.assertRaises(Exception):await raw.driver_connection.execute(sql)
            await raw.driver_connection.execute('ROLLBACK')
        self.assertEqual(await self.db.scalar(text("SELECT count(*) FROM content WHERE external_id='0'")),2)

    async def test_100_unique_cards_each_category_stable_pages_and_account_separation(self):
        await self.populate('movie',110);await self.populate('series',110)
        for category in ['movie','tv']:
            previous=await store.state(self.db,self.user.id)
            updated=await store.update(self.db,self.user.id,previous,DiscoveryIntent(category=category).model_dump(mode='json'),[],reset=True)
            await self.db.commit();all_ids=[];offset=0
            while offset is not None:
                page=await store.page(self.db,self.user.id,updated['feed_revision'],offset,20)
                all_ids.extend(card['id'] for card in page['items']);offset=page['next_offset']
                self.assertTrue(all(card['content_type']==category for card in page['items']))
            self.assertEqual(len(all_ids),110);self.assertEqual(len(set(all_ids)),110)
        other=await store.state(self.db,self.other.id)
        self.assertEqual(other['conversation'],[]);self.assertEqual(other['intent']['category'],'movie')

    async def test_catalog_prefilter_matches_the_full_catalog_hard_constraints(self):
        from app.discovery.catalog import catalog_cards
        await self.populate('movie',3);await self.populate('series',3)
        await self.db.execute(text("INSERT INTO movie_details(content_id,runtime_minutes) SELECT id,CASE external_id WHEN '0' THEN 85 WHEN '1' THEN 125 ELSE NULL END FROM content WHERE external_id IN ('0','1','2') AND type='movie'"))
        await self.db.execute(text("INSERT INTO series_details(content_id,episode_runtime_minutes) SELECT id,CASE external_id WHEN '0' THEN 20 WHEN '1' THEN 50 ELSE NULL END FROM content WHERE external_id IN ('0','1','2') AND type='series'"))
        await self.db.commit()
        full=await catalog_cards(self.db)
        for category,minutes in [('movie',90),('tv',30)]:
            intent=DiscoveryIntent(category=category,max_minutes=minutes)
            expected={card['id'] for _,card in full if hard_match(card,intent,'IT',14)}
            actual={card['id'] for _,card in await catalog_cards(self.db,intent=intent) if hard_match(card,intent,'IT',14)}
            self.assertEqual(actual,expected);self.assertEqual(len(actual),1)

    async def test_intent_reload_does_not_change_permanent_preferences_and_obsolete_pages_are_rejected(self):
        from fastapi import HTTPException
        self.db.add(UserPreference(id=uuid4(),user_id=self.user.id,preferred_types=['movie'],genre_weights={'horror':0.8}))
        await self.db.commit();previous=await store.state(self.db,self.user.id)
        updated=await store.update(self.db,self.user.id,previous,DiscoveryIntent(moods=['leggero']).model_dump(mode='json'),[{'role':'user','content':'TEST ONLY: stasera leggero'}])
        await self.db.commit();restored=await store.state(self.db,self.user.id)
        self.assertEqual(restored['intent']['moods'],['leggero']);self.assertEqual(len(restored['conversation']),1)
        weights=await self.db.scalar(text('SELECT genre_weights FROM user_preferences WHERE user_id=:user'),{'user':self.user.id})
        self.assertEqual(weights,{'horror':0.8})
        with self.assertRaises(HTTPException):await store.page(self.db,self.user.id,previous['feed_revision'])

    async def test_new_state_rls_only_exposes_owner_in_isolated_database(self):
        await store.state(self.db,self.user.id);await store.state(self.db,self.other.id)
        async with self.engine.begin() as conn:
            await conn.execute(text('SET LOCAL ROLE authenticated'))
            await conn.execute(text("SELECT set_config('request.jwt.claim.sub',:id,true)"),{'id':str(self.user.id)})
            self.assertEqual(await conn.scalar(text('SELECT count(*) FROM discovery_states')),1)
            self.assertEqual(await conn.scalar(text('SELECT count(*) FROM discovery_states WHERE user_id=:id'),{'id':self.other.id}),0)
            result=await conn.execute(text("UPDATE discovery_states SET conversation='[]' WHERE user_id=:id"),{'id':self.other.id})
            self.assertEqual(result.rowcount,0)

    async def test_observation_then_interest_and_duplicates_do_not_update_permanent_taste(self):
        from app.api.routes.interactions import record_interaction
        from app.discovery.decisions import save_decision
        from app.schemas import InteractionIn
        await self.populate('movie',1)
        content=await self.db.scalar(text('SELECT id FROM content LIMIT 1'))
        self.db.add(UserPreference(id=uuid4(),user_id=self.user.id,genre_weights={'Commedia':0.7},preferred_types=['movie']))
        await self.db.commit()
        await record_interaction(InteractionIn(content_id=content,interaction_type='LONG_VIEW'),self.user,self.db)
        self.assertEqual(await self.db.scalar(text('SELECT count(*) FROM swipes')),0)
        request=uuid4()
        first=await save_decision(self.db,self.user.id,content,'interested',request,0)
        second=await save_decision(self.db,self.user.id,content,'interested',request,0)
        self.assertTrue(first['interaction_saved']);self.assertTrue(second['duplicate'])
        self.assertEqual(second['decision_version'],1)
        self.assertEqual(await self.db.scalar(text('SELECT count(*) FROM swipes')),1)
        self.assertEqual(await self.db.scalar(text('SELECT genre_weights FROM user_preferences')),{'Commedia':0.7})

    async def test_watched_rating_refresh_keeps_unacted_cards_and_excludes_current_search_decisions(self):
        from app.discovery.decisions import save_decision
        from app.discovery import guided
        from pathlib import Path
        # This test uses guided sessions; prepare their schema only in the guarded disposable DB.
        async with self.engine.connect() as conn:
            raw=await conn.get_raw_connection()
            await raw.driver_connection.execute((Path(__file__).resolve().parents[1]/'supabase/migrations/20261117153906_guided_discovery.sql').read_text())
        store._capabilities.pop(self.engine,None)
        await self.populate('movie',40)
        previous=await store.state(self.db,self.user.id)
        previous=await store.update(self.db,self.user.id,previous,DiscoveryIntent().model_dump(mode='json'),[],reset=True)
        await self.db.commit()
        offered=await store.page(self.db,self.user.id,previous['feed_revision'],limit=20)
        self.assertEqual(len(offered['items']),20)
        session=await guided.start(self.db,self.user.id,previous['feed_revision'])
        passed={card['id'] for card in offered['items'][:15]}
        for card in offered['items'][:15]:
            await save_decision(self.db,self.user.id,UUID(card['id']),'not_now',uuid4(),0,UUID(session['id']))
        await save_decision(self.db,self.user.id,UUID(offered['items'][15]['id']),'watched_disliked',uuid4(),0)
        updated=await store.state(self.db,self.user.id)
        page=await store.page(self.db,self.user.id,updated['feed_revision'],limit=20)
        returned={card['id'] for card in page['items']}
        unacted={card['id'] for card in offered['items'][16:]}
        self.assertTrue(page['items'])
        self.assertTrue(passed.isdisjoint(returned))
        self.assertTrue(unacted.issubset(set(map(str,updated['candidate_ids']))))
        self.assertNotIn(offered['items'][15]['id'],returned)

    async def test_vault_includes_unsaved_watched_judgments(self):
        from app.api.routes.favorites import favorites
        from app.discovery.decisions import save_decision
        await self.populate('movie',1)
        content=await self.db.scalar(text('SELECT id FROM content WHERE type=:type'),{'type':'movie'})
        await save_decision(self.db,self.user.id,content,'watched_disliked',uuid4(),0)
        items=await favorites(self.user,self.db)
        judged=next(item for item in items if item['id']==str(content))
        self.assertTrue(judged['watched'])
        self.assertFalse(judged['saved'])
        self.assertEqual(judged['decision_kind'],'watched_disliked')

    async def test_modified_rating_replaces_current_contribution_and_old_retry_cannot_overwrite_it(self):
        from fastapi import HTTPException
        from app.discovery.decisions import save_decision
        await self.populate('movie',1);content=await self.db.scalar(text('SELECT id FROM content LIMIT 1'))
        old=uuid4();await save_decision(self.db,self.user.id,content,'watched_liked',old,0)
        changed=await save_decision(self.db,self.user.id,content,'watched_disliked',uuid4(),1)
        self.assertEqual(changed['decision_version'],2)
        with self.assertRaises(HTTPException):await save_decision(self.db,self.user.id,content,'watched_liked',old,0)
        self.assertEqual(await self.db.scalar(text('SELECT decision_kind FROM swipes')),'watched_disliked')

    async def test_super_is_saved_once_and_quota_is_not_multiplied_by_retry(self):
        from fastapi import HTTPException
        from app.discovery.decisions import save_decision
        await self.populate('movie',3);ids=list((await self.db.scalars(text('SELECT id FROM content ORDER BY id'))).all())
        request=uuid4();a=await save_decision(self.db,self.user.id,ids[0],'superlike',request,0)
        b=await save_decision(self.db,self.user.id,ids[0],'superlike',request,0)
        self.assertEqual(a['remaining_super_likes'],1);self.assertEqual(b['remaining_super_likes'],1)
        await save_decision(self.db,self.user.id,ids[1],'superlike',uuid4(),0)
        with self.assertRaises(HTTPException):await save_decision(self.db,self.user.id,ids[2],'superlike',uuid4(),0)
        self.assertEqual(await self.db.scalar(text('SELECT count(*) FROM watchlist')),2)
        self.assertEqual(await self.db.scalar(text('SELECT count(*) FROM swipes')),2)

    async def test_ingestion_is_idempotent_preserves_ids_and_keeps_film_tv_ids_separate(self):
        from app.ingestion.tmdb_catalog import persist
        fixture={'id':100,'adult':False,'title':'TEST ONLY film','name':'TEST ONLY tv','overview':'Synthetic isolated provider fixture',
          'release_date':'2000-01-01','first_air_date':'2000-01-01','poster_path':'/fixture.jpg','runtime':85,
          'genres':[{'id':35,'name':'Commedia'}],'keywords':{'keywords':[{'id':1,'name':'TEST_ONLY_TAG'}]}}
        offers={'results':{'IT':{'link':'https://www.themoviedb.org/movie/100/watch','flatrate':[{'provider_id':8,'provider_name':'TEST ONLY Netflix'}],
          'rent':[{'provider_id':8,'provider_name':'TEST ONLY Netflix'}]}}}
        self.assertEqual(await persist(self.db,fixture,offers,'movie','IT','https://image.tmdb.org/t/p/w500'),'imported');await self.db.commit()
        original=await self.db.scalar(text("SELECT id FROM content WHERE type='movie'"))
        self.assertEqual(await persist(self.db,{**fixture,'runtime':None},offers,'movie','IT','https://image.tmdb.org/t/p/w500'),'updated');await self.db.commit()
        self.assertEqual(await self.db.scalar(text("SELECT id FROM content WHERE type='movie'")),original)
        self.assertEqual(await self.db.scalar(text('SELECT runtime_minutes FROM movie_details')),85)
        self.assertEqual(await self.db.scalar(text('SELECT count(*) FROM content_providers')),2)
        await persist(self.db,fixture,{'results':{}},'tv','IT','https://image.tmdb.org/t/p/w500');await self.db.commit()
        self.assertEqual(await self.db.scalar(text('SELECT count(*) FROM content')),2)
        self.assertEqual(await persist(self.db,{**fixture,'overview':''},offers,'movie','IT','https://image.tmdb.org/t/p/w500'),'updated')
        self.assertTrue(await self.db.scalar(text("SELECT description<>'' FROM content WHERE id=:id"),{'id':original}))

    async def test_unreliable_regional_provider_response_preserves_existing_availability(self):
        from app.ingestion.tmdb_catalog import persist
        content=Content(
            type='movie',source='tmdb',external_id='120',title='Existing title',
            description='Existing description',cover_url='https://example.com/existing.jpg',
            release_date=date(2000,1,1),is_adult=False,
        )
        self.db.add(content)
        await self.db.flush()
        provider_id=uuid4()
        await self.db.execute(text("""
            INSERT INTO providers(id,name,provider_type)
            VALUES(:id,'TEST ONLY Existing Provider','streaming')
        """),{'id':provider_id})
        await self.db.execute(text("""
            INSERT INTO content_providers(content_id,provider_id,availability_type,region_code,url)
            VALUES(:content,:provider,'flatrate','IT','https://www.themoviedb.org/movie/120/watch')
        """),{'content':content.id,'provider':provider_id})
        await self.db.commit()
        details={
            'id':120,'adult':False,'title':'Updated title','overview':'Updated description',
            'poster_path':'/updated.jpg','release_date':'2000-01-01',
        }

        for offers in (
            {'id':120,'results':{}},
            {'id':120,'results':{'IT':{'flatrate':[]}}},
        ):
            result=await persist(
                self.db,details,offers,'movie','IT','https://image.tmdb.org/t/p/w500'
            )
            await self.db.commit()
            self.assertEqual(result,'updated')
            self.assertEqual(
                await self.db.scalar(text("""
                    SELECT count(*) FROM content_providers
                    WHERE content_id=:content AND region_code='IT'
                """),{'content':content.id}),
                1,
            )

    async def test_reliable_region_payload_replaces_only_that_regions_availability(self):
        from app.ingestion.tmdb_catalog import persist
        content=Content(
            type='movie',source='tmdb',external_id='122',title='Existing title',
            description='Existing description',cover_url='https://example.com/existing.jpg',
            release_date=date(2000,1,1),is_adult=False,
        )
        self.db.add(content)
        await self.db.flush()
        old_provider_id=uuid4()
        await self.db.execute(text("""
            INSERT INTO providers(id,name,provider_type)
            VALUES(:id,'TEST ONLY Existing Provider','streaming')
        """),{'id':old_provider_id})
        await self.db.execute(text("""
            INSERT INTO content_providers(content_id,provider_id,availability_type,region_code,url)
            VALUES(:content,:provider,'flatrate','IT','https://www.themoviedb.org/movie/122/watch'),
                  (:content,:provider,'flatrate','FR','https://www.themoviedb.org/movie/122/watch')
        """),{'content':content.id,'provider':old_provider_id})
        await self.db.commit()
        details={
            'id':122,'adult':False,'title':'Updated title','overview':'Updated description',
            'poster_path':'/updated.jpg','release_date':'2000-01-01',
        }

        result=await persist(
            self.db,
            details,
            {'id':122,'results':{'IT':{
                'link':'https://www.themoviedb.org/movie/122/watch',
                'flatrate':[],
            }}},
            'movie','IT','https://image.tmdb.org/t/p/w500',
        )
        await self.db.commit()
        self.assertEqual(result,'updated')
        self.assertEqual(await self.db.scalar(text("""
            SELECT count(*) FROM content_providers
            WHERE content_id=:content AND region_code='IT'
        """),{'content':content.id}),0)
        self.assertEqual(await self.db.scalar(text("""
            SELECT count(*) FROM content_providers
            WHERE content_id=:content AND region_code='FR'
        """),{'content':content.id}),1)

        result=await persist(
            self.db,
            details,
            {'id':122,'results':{'IT':{
                'link':'https://www.themoviedb.org/movie/122/watch',
                'flatrate':[{'provider_id':8,'provider_name':'TEST ONLY Replacement Provider'}],
            }}},
            'movie','IT','https://image.tmdb.org/t/p/w500',
        )
        await self.db.commit()
        rows=(await self.db.execute(text("""
            SELECT cp.region_code,p.name,cp.availability_type
            FROM content_providers cp JOIN providers p ON p.id=cp.provider_id
            WHERE cp.content_id=:content
        """),{'content':content.id})).all()
        self.assertEqual(result,'updated')
        self.assertEqual(
            {(row.region_code,row.name,row.availability_type) for row in rows},
            {
                ('IT','TEST ONLY Replacement Provider','flatrate'),
                ('FR','TEST ONLY Existing Provider','flatrate'),
            },
        )

    async def test_series_upsert_preserves_in_production_when_tmdb_omits_value(self):
        from app.ingestion.tmdb_catalog import persist
        content=Content(
            type='series',source='tmdb',external_id='121',title='Existing series',
            description='Existing description',cover_url='https://example.com/existing.jpg',
            release_date=date(2000,1,1),is_adult=False,
        )
        self.db.add(content)
        await self.db.flush()
        await self.db.execute(text("""
            INSERT INTO series_details(content_id,in_production)
            VALUES(:content,true)
        """),{'content':content.id})
        await self.db.commit()
        details={
            'id':121,'adult':False,'name':'Updated series','overview':'Updated description',
            'poster_path':'/updated.jpg','first_air_date':'2000-01-01',
        }

        result=await persist(
            self.db,details,{'id':121,'results':{}},'tv','IT','https://image.tmdb.org/t/p/w500'
        )
        await self.db.commit()

        self.assertEqual(result,'updated')
        self.assertTrue(await self.db.scalar(text("""
            SELECT in_production FROM series_details WHERE content_id=:content
        """),{'content':content.id}))

    async def test_ingestion_saves_title_and_description_languages_independently(self):
        from app.ingestion.tmdb_catalog import persist
        italian={'id':110,'adult':False,'title':'Titolo italiano','overview':'   ','poster_path':'/it.jpg',
                 'release_date':'2000-01-01','original_language':'ja'}
        english={'id':110,'adult':False,'title':'English title','overview':'English overview','poster_path':'/en.jpg'}
        result=await persist(
            self.db,italian,{'results':{}},'movie','IT','https://image.tmdb.org/t/p/w500',english
        )
        await self.db.commit()
        row=(await self.db.execute(text("""
            SELECT title,description,title_language,description_language,translation_status,original_language,cover_url
            FROM content WHERE external_id='110'
        """))).one()

        self.assertEqual(result,'imported')
        self.assertEqual(row.title,'Titolo italiano')
        self.assertEqual(row.title_language,'it-IT')
        self.assertEqual(row.description,'English overview')
        self.assertEqual(row.description_language,'en-US')
        self.assertEqual(row.translation_status,'pending')
        self.assertEqual(row.original_language,'ja')
        self.assertEqual(row.cover_url,'https://image.tmdb.org/t/p/w500/it.jpg')

    async def test_existing_text_priority_is_applied_independently_per_field(self):
        from app.ingestion.tmdb_catalog import persist
        existing=Content(
            type='movie',source='tmdb',external_id='111',title='Titolo italiano conservato',
            description=None,title_language='it-IT',description_language=None,
        )
        self.db.add(existing)
        await self.db.commit()
        italian={'id':111,'adult':False,'title':'  ','overview':'','poster_path':'/it.jpg',
                 'release_date':'2000-01-01','original_language':'en'}
        english={'id':111,'adult':False,'title':'English title','overview':'English overview','poster_path':'/en.jpg'}

        await persist(self.db,italian,{'results':{}},'movie','IT','https://image.tmdb.org/t/p/w500',english)
        await self.db.commit()
        row=(await self.db.execute(text("""
            SELECT title,description,title_language,description_language,translation_status
            FROM content WHERE external_id='111'
        """))).one()
        self.assertEqual(row.title,'Titolo italiano conservato')
        self.assertEqual(row.title_language,'it-IT')
        self.assertEqual(row.description,'English overview')
        self.assertEqual(row.description_language,'en-US')
        self.assertEqual(row.translation_status,'pending')

        italian['overview']='Nuova descrizione italiana'
        await persist(self.db,italian,{'results':{}},'movie','IT','https://image.tmdb.org/t/p/w500',english)
        await self.db.commit()
        row=(await self.db.execute(text("""
            SELECT title,description,title_language,description_language,translation_status
            FROM content WHERE external_id='111'
        """))).one()
        self.assertEqual(row.title,'Titolo italiano conservato')
        self.assertEqual(row.title_language,'it-IT')
        self.assertEqual(row.description,'Nuova descrizione italiana')
        self.assertEqual(row.description_language,'it-IT')
        self.assertEqual(row.translation_status,'not_needed')

    async def test_unknown_existing_text_is_protected_from_english_but_replaced_by_italian(self):
        from app.ingestion.tmdb_catalog import persist
        existing=Content(
            type='movie',source='tmdb',external_id='112',title='Titolo non classificato',
            description='Descrizione non classificata',title_language=None,description_language='unknown',
        )
        self.db.add(existing)
        await self.db.commit()
        italian={'id':112,'adult':False,'title':'','overview':'Descrizione italiana','poster_path':'/it.jpg',
                 'release_date':'2000-01-01','original_language':'en'}
        english={'id':112,'adult':False,'title':'English title','overview':'English overview','poster_path':'/en.jpg'}

        await persist(self.db,italian,{'results':{}},'movie','IT','https://image.tmdb.org/t/p/w500',english)
        await self.db.commit()
        row=(await self.db.execute(text("""
            SELECT title,description,title_language,description_language,translation_status
            FROM content WHERE external_id='112'
        """))).one()
        self.assertEqual(row.title,'Titolo non classificato')
        self.assertIsNone(row.title_language)
        self.assertEqual(row.description,'Descrizione italiana')
        self.assertEqual(row.description_language,'it-IT')
        self.assertEqual(row.translation_status,'unknown')

    async def test_existing_english_values_refresh_from_english_fallback(self):
        from app.ingestion.tmdb_catalog import persist
        existing=Content(
            type='movie',source='tmdb',external_id='113',title='Old English title',
            description='Old English overview',title_language='en-US',description_language='en-US',
            translation_status='pending',
        )
        self.db.add(existing)
        await self.db.commit()
        italian={'id':113,'adult':False,'title':'','overview':'','poster_path':'/it.jpg',
                 'release_date':'2000-01-01','original_language':'ja'}
        english={'id':113,'adult':False,'title':'New English title','overview':'New English overview','poster_path':'/en.jpg'}

        await persist(self.db,italian,{'results':{}},'movie','IT','https://image.tmdb.org/t/p/w500',english)
        await self.db.commit()
        row=(await self.db.execute(text("""
            SELECT title,description,title_language,description_language,translation_status
            FROM content WHERE external_id='113'
        """))).one()
        self.assertEqual(row.title,'New English title')
        self.assertEqual(row.description,'New English overview')
        self.assertEqual(row.title_language,'en-US')
        self.assertEqual(row.description_language,'en-US')
        self.assertEqual(row.translation_status,'pending')

    async def test_multilingual_upsert_prioritizes_each_field_and_recomputes_status(self):
        from app.ingestion.tmdb_catalog import persist
        existing=Content(
            type='movie',source='tmdb',external_id='114',title='Titolo italiano originale',
            description='Old English overview',cover_url='https://example.com/old.jpg',
            title_language='it-IT',description_language='en-US',translation_status='pending',
        )
        self.db.add(existing)
        await self.db.commit()
        italian={'id':114,'adult':False,'title':'','overview':'','poster_path':'/it.jpg',
                 'release_date':'2000-01-01','original_language':'ja'}
        english={'id':114,'adult':False,'title':'English title refresh',
                 'overview':'English overview refresh','poster_path':'/en.jpg'}

        await persist(self.db,italian,{'results':{}},'movie','IT','https://image.tmdb.org/t/p/w500',english)
        await self.db.commit()
        row=(await self.db.execute(text("""
            SELECT title,description,title_language,description_language,translation_status
            FROM content WHERE external_id='114'
        """))).one()
        self.assertEqual(row.title,'Titolo italiano originale')
        self.assertEqual(row.title_language,'it-IT')
        self.assertEqual(row.description,'English overview refresh')
        self.assertEqual(row.description_language,'en-US')
        self.assertEqual(row.translation_status,'pending')

        italian.update(title='Nuovo titolo italiano',overview='Nuova descrizione italiana')
        await persist(self.db,italian,{'results':{}},'movie','IT','https://image.tmdb.org/t/p/w500',english)
        await self.db.commit()
        row=(await self.db.execute(text("""
            SELECT title,description,title_language,description_language,translation_status
            FROM content WHERE external_id='114'
        """))).one()
        self.assertEqual(row.title,'Nuovo titolo italiano')
        self.assertEqual(row.description,'Nuova descrizione italiana')
        self.assertEqual(row.title_language,'it-IT')
        self.assertEqual(row.description_language,'it-IT')
        self.assertEqual(row.translation_status,'not_needed')

    async def test_multilingual_upsert_preserves_unknown_text_for_english_and_replaces_it_with_italian(self):
        from app.ingestion.tmdb_catalog import persist
        existing=Content(
            type='movie',source='tmdb',external_id='115',title='Titolo non classificato',
            description='Descrizione non classificata',cover_url='https://example.com/old.jpg',
            title_language=None,description_language='unknown',
        )
        self.db.add(existing)
        await self.db.commit()
        italian={'id':115,'adult':False,'title':'','overview':'','poster_path':'/it.jpg',
                 'release_date':'2000-01-01','original_language':'en'}
        english={'id':115,'adult':False,'title':'English title','overview':'English overview','poster_path':'/en.jpg'}

        await persist(self.db,italian,{'results':{}},'movie','IT','https://image.tmdb.org/t/p/w500',english)
        await self.db.commit()
        row=(await self.db.execute(text("""
            SELECT title,description,title_language,description_language,translation_status
            FROM content WHERE external_id='115'
        """))).one()
        self.assertEqual(row.title,'Titolo non classificato')
        self.assertIsNone(row.title_language)
        self.assertEqual(row.description,'Descrizione non classificata')
        self.assertEqual(row.description_language,'unknown')
        self.assertEqual(row.translation_status,'unknown')

        italian.update(title='Titolo italiano',overview='Descrizione italiana')
        await persist(self.db,italian,{'results':{}},'movie','IT','https://image.tmdb.org/t/p/w500',english)
        await self.db.commit()
        row=(await self.db.execute(text("""
            SELECT title,description,title_language,description_language,translation_status
            FROM content WHERE external_id='115'
        """))).one()
        self.assertEqual(row.title,'Titolo italiano')
        self.assertEqual(row.description,'Descrizione italiana')
        self.assertEqual(row.title_language,'it-IT')
        self.assertEqual(row.description_language,'it-IT')
        self.assertEqual(row.translation_status,'not_needed')

    async def test_incomplete_existing_record_can_be_updated_without_description(self):
        from app.ingestion.tmdb_catalog import persist
        existing=Content(
            type='movie',source='tmdb',external_id='116',title='Titolo esistente',
            description=None,cover_url='https://example.com/existing.jpg',title_language='it-IT',
        )
        self.db.add(existing)
        await self.db.commit()
        italian={'id':116,'adult':False,'title':'Titolo candidato','overview':'','poster_path':'/new.jpg',
                 'release_date':'2000-01-01','original_language':'ja'}
        english={'id':116,'adult':False,'title':'English candidate','overview':'   ','poster_path':'/en.jpg'}

        result=await persist(
            self.db,italian,{'results':{}},'movie','IT','https://image.tmdb.org/t/p/w500',english
        )
        await self.db.commit()
        row=(await self.db.execute(text("""
            SELECT title,description,cover_url FROM content WHERE external_id='116'
        """))).one()
        self.assertEqual(result,'updated')
        self.assertEqual(row.title,'Titolo candidato')
        self.assertIsNone(row.description)
        self.assertEqual(row.cover_url,'https://image.tmdb.org/t/p/w500/new.jpg')

    async def test_existing_poster_satisfies_upsert_when_tmdb_has_no_poster(self):
        from app.ingestion.tmdb_catalog import persist
        existing=Content(
            type='movie',source='tmdb',external_id='117',title='Titolo precedente',
            description='Descrizione precedente',cover_url='https://example.com/saved.jpg',
            title_language='it-IT',description_language='it-IT',
        )
        self.db.add(existing)
        await self.db.commit()
        italian={'id':117,'adult':False,'title':'Nuovo titolo','overview':'Nuova descrizione','poster_path':'',
                 'release_date':'2000-01-01','original_language':'ja'}
        english={'id':117,'adult':False,'title':'English title','overview':'English overview','poster_path':'  '}

        result=await persist(
            self.db,italian,{'results':{}},'movie','IT','https://image.tmdb.org/t/p/w500',english
        )
        await self.db.commit()
        row=(await self.db.execute(text("""
            SELECT title,description,title_language,description_language,cover_url,translation_status
            FROM content WHERE external_id='117'
        """))).one()
        self.assertEqual(result,'updated')
        self.assertEqual(row.title,'Nuovo titolo')
        self.assertEqual(row.description,'Nuova descrizione')
        self.assertEqual(row.cover_url,'https://example.com/saved.jpg')
        self.assertEqual(row.translation_status,'not_needed')

    async def test_concurrent_english_upsert_preserves_latest_italian_values_and_status(self):
        import asyncio
        from app.ingestion.tmdb_catalog import persist
        existing=Content(
            type='movie',source='tmdb',external_id='118',title='Old English title',
            description='Old English overview',cover_url='https://example.com/saved.jpg',
            title_language='en-US',description_language='en-US',translation_status='pending',
        )
        self.db.add(existing)
        await self.db.commit()
        blocker=self.sessions()
        worker=self.sessions()
        upsert_ready=asyncio.Event()
        continue_upsert=asyncio.Event()

        class PausedUpsert:
            def __init__(self,session):
                self.session=session

            async def execute(self,statement,*args,**kwargs):
                if getattr(statement,'is_insert',False) and getattr(getattr(statement,'table',None),'name',None)=='content':
                    upsert_ready.set()
                    await continue_upsert.wait()
                return await self.session.execute(statement,*args,**kwargs)

        italian={'id':118,'adult':False,'title':'','overview':'','poster_path':'/new.jpg',
                 'release_date':'2000-01-01','original_language':'ja'}
        english={'id':118,'adult':False,'title':'English refresh','overview':'English refresh',
                 'poster_path':'/en.jpg'}
        task=asyncio.create_task(persist(
            PausedUpsert(worker),italian,{'results':{}},'movie','IT','https://image.tmdb.org/t/p/w500',english
        ))
        try:
            await asyncio.wait_for(upsert_ready.wait(),timeout=5)
            await blocker.execute(text("""
                UPDATE content
                SET title='Latest Italian title',description='Latest Italian overview',
                    title_language='it-IT',description_language='it-IT',
                    translation_status='not_needed'
                WHERE external_id='118'
            """))
            continue_upsert.set()
            waiting=False
            for _ in range(300):
                waiting=await self.db.scalar(text("""
                    SELECT EXISTS(
                        SELECT 1 FROM pg_stat_activity
                        WHERE datname=current_database()
                          AND wait_event_type='Lock'
                          AND query ILIKE '%INSERT INTO content%'
                          AND query ILIKE '%ON CONFLICT%'
                    )
                """))
                if waiting:break
                if task.done():
                    await task
                    break
                await asyncio.sleep(0.01)
            activity=(await self.db.execute(text("""
                SELECT pid,state,wait_event_type,wait_event,left(query,180) AS query
                FROM pg_stat_activity
                WHERE datname=current_database() AND pid<>pg_backend_pid()
            """))).all()
            self.assertTrue(
                waiting,
                f'English upsert did not reach the controlled conflict point: {activity!r}',
            )
            await blocker.commit()
            self.assertEqual(await asyncio.wait_for(task,timeout=5),'updated')
            await worker.commit()
        finally:
            continue_upsert.set()
            if blocker.in_transaction():await blocker.rollback()
            if not task.done():
                task.cancel()
                await asyncio.gather(task,return_exceptions=True)
            await worker.close()
            await blocker.close()

        row=(await self.db.execute(text("""
            SELECT title,description,title_language,description_language,translation_status
            FROM content WHERE external_id='118'
        """))).one()
        self.assertEqual(row.title,'Latest Italian title')
        self.assertEqual(row.description,'Latest Italian overview')
        self.assertEqual(row.title_language,'it-IT')
        self.assertEqual(row.description_language,'it-IT')
        self.assertEqual(row.translation_status,'not_needed')

    async def test_chat_changes_shared_intent_but_informational_reply_does_not_change_feed(self):
        from app.api.routes.discovery import chat,reset
        from app.discovery.contracts import ChatRequest,IntentUpdate
        await self.populate('movie',2);previous=await store.state(self.db,self.user.id)
        operation=ChatOperation(operation='update_intent',assistant_message='TEST ONLY',intent=DiscoveryIntent(moods=['leggero']))
        with patch('app.api.routes.discovery.converse',AsyncMock(return_value=(operation,{'input_tokens':1,'output_tokens':1}))):
            response=await chat(ChatRequest(version=previous['version'],message='TEST ONLY: leggero stasera'),self.user,self.db)
        self.assertEqual(response['state']['intent']['moods'],['leggero'])
        revision=response['state']['feed_revision'];version=response['state']['version']
        info=ChatOperation(operation='inform',assistant_message='TEST ONLY: trama non disponibile')
        with patch('app.api.routes.discovery.converse',AsyncMock(return_value=(info,{}))):
            response=await chat(ChatRequest(version=version,message='TEST ONLY: di cosa parla?'),self.user,self.db)
        self.assertEqual(response['state']['feed_revision'],revision)
        self.assertEqual(len((await store.state(self.db,self.user.id))['conversation']),4)
        cleared=await reset(IntentUpdate(version=response['state']['version'],intent=DiscoveryIntent()),self.user,self.db)
        # Global discovery mandate: reset criteria while retaining the conversation.
        self.assertEqual(cleared['conversation'][:4],response['state']['conversation'])
        self.assertEqual(cleared['intent']['moods'],[])

    async def test_chat_failure_or_arbitrary_context_never_changes_state(self):
        from fastapi import HTTPException
        from app.api.routes.discovery import chat
        from app.discovery.contracts import ChatRequest
        previous=await store.state(self.db,self.user.id)
        with patch('app.api.routes.discovery.converse',AsyncMock(side_effect=HTTPException(503,detail={'code':'ai_unavailable'}))):
            with self.assertRaises(HTTPException):await chat(ChatRequest(version=previous['version'],message='TEST ONLY'),self.user,self.db)
        restored=await store.state(self.db,self.user.id);self.assertEqual(restored['version'],previous['version']);self.assertEqual(restored['conversation'],[])
        mock=AsyncMock()
        with patch('app.api.routes.discovery.converse',mock):
            with self.assertRaises(HTTPException):await chat(ChatRequest(version=previous['version'],message='TEST ONLY',selected_content_id=uuid4()),self.user,self.db)
        mock.assert_not_awaited()

    async def test_not_now_expires_and_a_new_intention_can_defer_it_again(self):
        from app.discovery.decisions import save_decision
        await self.populate('movie',1);content=await self.db.scalar(text('SELECT id FROM content LIMIT 1'));request=uuid4()
        await save_decision(self.db,self.user.id,content,'not_now',request,0)
        await self.db.execute(text("UPDATE swipes SET updated_at=now()-interval '25 hours'"));await self.db.commit()
        self.assertFalse((await store.decision_status(self.db,self.user.id))[str(content)]['excluded'])
        duplicate=await save_decision(self.db,self.user.id,content,'not_now',request,0)
        self.assertTrue(duplicate['duplicate'])
        self.assertFalse((await store.decision_status(self.db,self.user.id))[str(content)]['excluded'])
        renewed=await save_decision(self.db,self.user.id,content,'not_now',uuid4(),1)
        self.assertEqual(renewed['decision_version'],2)
        self.assertTrue((await store.decision_status(self.db,self.user.id))[str(content)]['excluded'])

    async def test_permanent_preference_proposal_waits_for_explicit_confirmation_and_survives_reload(self):
        from app.api.routes.discovery import chat,save_preferences
        from app.discovery.contracts import ChatRequest,DurablePreferences
        from app.models.entities import Genre,ContentGenre
        await self.populate('movie',1);content=await self.db.scalar(text('SELECT id FROM content LIMIT 1'));genre=Genre(id=uuid4(),name='Horror')
        self.db.add(genre);await self.db.flush();self.db.add(ContentGenre(content_id=content,genre_id=genre.id));await self.db.commit()
        previous=await store.state(self.db,self.user.id)
        proposed=DurablePreferences(avoid_genres=['Horror'])
        operation=ChatOperation(operation='propose_preference',assistant_message='TEST ONLY proposta da confermare',preference_proposal=proposed)
        with patch('app.api.routes.discovery.converse',AsyncMock(return_value=(operation,{}))):
            result=await chat(ChatRequest(version=previous['version'],message='TEST ONLY: mai horror'),self.user,self.db)
        self.assertEqual((await store.preferences(self.db,self.user.id)).avoid_genres,[])
        restored=await store.state(self.db,self.user.id);self.assertIn('preference_proposal',restored['conversation'][-1])
        await save_preferences(proposed,self.user,self.db)
        async with self.sessions() as other_session:
            self.assertEqual((await store.preferences(other_session,self.user.id)).avoid_genres,['Horror'])
            self.assertEqual((await store.preferences(other_session,self.other.id)).avoid_genres,[])
        # Preserve the proposal as history; only pending proposals remain actionable.
        proposals=[row for row in (await store.state(self.db,self.user.id))['conversation'] if row.get('preference_proposal')]
        self.assertEqual(len(proposals),1);self.assertEqual(proposals[0]['proposal_status'],'accepted')

    async def test_concurrent_duplicate_super_requests_have_one_effect(self):
        import asyncio
        from app.discovery.decisions import save_decision
        await self.populate('movie',1);content=await self.db.scalar(text('SELECT id FROM content LIMIT 1'));await self.db.commit();request=uuid4()
        async def send():
            async with self.sessions() as connection:return await save_decision(connection,self.user.id,content,'superlike',request,0)
        results=await asyncio.gather(send(),send())
        self.assertEqual(sum(result['duplicate'] for result in results),1)
        self.assertEqual(await self.db.scalar(text('SELECT count(*) FROM watchlist')),1)
        self.assertEqual(await self.db.scalar(text('SELECT count(*) FROM swipes')),1)

    async def test_concurrent_catalog_writers_reuse_taxonomies_and_provider_identity(self):
        import asyncio
        from app.ingestion.tmdb_catalog import persist
        async def save(index):
            async with self.sessions() as db:
                details={'id':90000+index,'title':'TEST ONLY batch','adult':False,'overview':'Isolated fixture','poster_path':'/fixture.jpg',
                  'release_date':'2000-01-01','genres':[{'name':'TEST shared genre'}],'keywords':{'keywords':[{'name':'TEST shared tag'}]},'runtime':85}
                offers={'results':{'IT':{'link':'https://www.themoviedb.org/movie/90000/watch','flatrate':[{'provider_id':12345,'provider_name':'TEST shared provider'}]}}}
                await persist(db,details,offers,'movie','IT','https://image.tmdb.org/t/p/w500');await db.commit()
        await asyncio.gather(*(save(i) for i in range(4)))
        self.assertEqual(await self.db.scalar(text("SELECT count(*) FROM content WHERE external_id IN ('90000','90001','90002','90003')")),4)
        self.assertEqual(await self.db.scalar(text("SELECT count(*) FROM genres WHERE name='TEST shared genre'")),1)
        self.assertEqual(await self.db.scalar(text('SELECT count(*) FROM content_genres')),4)
        self.assertEqual(await self.db.scalar(text('SELECT count(*) FROM content_tags')),4)
        self.assertEqual(await self.db.scalar(text('SELECT count(*) FROM providers WHERE tmdb_id=12345')),1)
        self.assertEqual(await self.db.scalar(text('SELECT count(*) FROM content_providers')),4)
