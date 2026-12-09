import os,unittest
from uuid import uuid4
from sqlalchemy import text
from fastapi import HTTPException
from app.models.entities import Profile
from app.api.routes.favorites import add_favorite,favorites,mark_watched,Watched
from app.discovery.decisions import save_decision
from app.discovery.quota import used
from app.discovery import guided
import test_guided as base

@unittest.skipUnless(os.getenv('GAAS_TEST_POSTGRES')=='1','Requires isolated PostgreSQL')
class CoreExperienceTests(unittest.IsolatedAsyncioTestCase):
    asyncSetUp=base.GuidedTests.asyncSetUp
    asyncTearDown=base.GuidedTests.asyncTearDown
    async def test_bookmark_confirmation_identifies_only_the_first_insertion(self):
        user=Profile(id=self.user)
        first=await add_favorite(self.cards[0],user,self.db)
        repeat=await add_favorite(self.cards[0],user,self.db)
        self.assertEqual(first,{'ok':True,'created':True})
        self.assertEqual(repeat,{'ok':True,'created':False})
        self.assertEqual(await self.db.scalar(text('SELECT count(*) FROM watchlist WHERE user_id=:u AND content_id=:c'),{'u':self.user,'c':self.cards[0]}),1)
    async def test_ordinary_bookmarks_have_no_quota_and_never_make_a_vote(self):
        user=Profile(id=self.user)
        for c in self.cards[:5]:await add_favorite(c,user,self.db)
        self.assertEqual(await used(self.db,self.user),0)
        self.assertEqual(await self.db.scalar(text('SELECT count(*) FROM swipes')),0)
        self.assertEqual(len(await favorites(user,self.db)),5)
        for c in self.cards[5:7]:await save_decision(self.db,self.user,c,'superlike',uuid4(),0,self.sid)
        self.assertEqual(await used(self.db,self.user),2)
        await add_favorite(self.cards[7],user,self.db)
        with self.assertRaises(HTTPException) as error:await save_decision(self.db,self.user,self.cards[8],'superlike',uuid4(),0,self.sid)
        self.assertEqual(error.exception.detail['code'],'super_limit');await self.db.rollback()
    async def test_watched_without_judgment_stays_saved_and_positive_vote_does_not_auto_save(self):
        user=Profile(id=self.user)
        await add_favorite(self.cards[0],user,self.db)
        await mark_watched(self.cards[0],Watched(watched=True),user,self.db)
        data=await favorites(user,self.db);self.assertTrue(data[0]['watched']);self.assertIsNone(data[0]['decision_kind'])
        await save_decision(self.db,self.user,self.cards[1],'watched_liked',uuid4(),0)
        self.assertEqual(await self.db.scalar(text('SELECT count(*) FROM watchlist')),1)
        with self.assertRaises(HTTPException):await save_decision(self.db,self.user,self.cards[1],'interested',uuid4(),1)
        await self.db.rollback()
        self.assertEqual(await self.db.scalar(text('SELECT decision_kind FROM swipes WHERE content_id=:c'),{'c':self.cards[1]}),'watched_liked')
    async def test_more_than_twenty_decisions_do_not_close_a_session_or_force_a_match(self):
        # Twenty actual distinct confirmations, plus a repeat, with insufficient metadata dimensions.
        for c in self.cards:result=await save_decision(self.db,self.user,c,'not_now',uuid4(),0,self.sid)
        self.assertEqual(result['guided_session']['decision_count'],20);self.assertEqual(result['guided_session']['status'],'ACTIVE')
        duplicate=await save_decision(self.db,self.user,self.cards[0],'not_now',uuid4(),1,self.sid)
        self.assertTrue(duplicate['duplicate']);self.assertEqual(duplicate['guided_session']['decision_count'],20)
    async def test_rank_uses_whole_catalog_and_excludes_only_current_discard_and_consumed(self):
        await save_decision(self.db,self.user,self.cards[0],'interested',uuid4(),0,self.sid)
        await save_decision(self.db,self.user,self.cards[1],'not_now',uuid4(),0,self.sid)
        await save_decision(self.db,self.user,self.cards[2],'watched_liked',uuid4(),0)
        cards,ranked,_,_=await guided.ranked_candidates(self.db,await guided.read(self.db,self.user,self.sid))
        ids={c['id'] for c in ranked}
        self.assertIn(str(self.cards[0]),ids);self.assertIn(str(self.cards[3]),ids)
        self.assertNotIn(str(self.cards[1]),ids);self.assertNotIn(str(self.cards[2]),ids)
    async def test_bookmark_lists_are_owned_and_reread_after_a_new_session(self):
        await add_favorite(self.cards[0],Profile(id=self.user),self.db)
        self.assertEqual(await favorites(Profile(id=self.other),self.db),[])
        async with self.sessions() as db:self.assertEqual(len(await favorites(Profile(id=self.user),db)),1)

    async def test_vault_preserves_legacy_saves_in_inactive_categories(self):
        await self.db.execute(text("UPDATE content SET type='book' WHERE id=:c"),{'c':self.cards[0]})
        await self.db.execute(text('INSERT INTO watchlist(id,user_id,content_id,watched) VALUES(:id,:user,:c,false)'),{'id':uuid4(),'user':self.user,'c':self.cards[0]})
        await self.db.commit()
        listed=await favorites(Profile(id=self.user),self.db)
        self.assertEqual([(item['id'],item['content_type'],item['saved']) for item in listed],[(str(self.cards[0]),'book',True)])
        self.assertEqual(await self.db.scalar(text('SELECT count(*) FROM watchlist')),1)

    async def test_neutral_consumption_has_a_receipt_but_neither_bookmark_nor_rating(self):
        from app.discovery.consumption import mark,consumed_sql
        from app.discovery.signals import profile_summary
        request=uuid4();result=await mark(self.db,self.user,self.cards[0],True,request)
        self.assertTrue(result['consumption_saved']);self.assertFalse(result['taste_updated'])
        self.assertTrue((await mark(self.db,self.user,self.cards[0],True,request))['duplicate'])
        self.assertEqual(await self.db.scalar(text('SELECT count(*) FROM swipes')),0)
        self.assertEqual(await self.db.scalar(text('SELECT count(*) FROM watchlist')),0)
        summary=await profile_summary(self.db,self.user)
        self.assertEqual(summary['activity']['watched_unrated'],1);self.assertEqual(summary['derived_taste']['genre_weights'],{})
        self.assertEqual(summary['decisions'][0]['decision_kind'],'watched_unrated')
        async with self.sessions() as db:
            self.assertIn(self.cards[0],(await db.scalars(text(consumed_sql()),{'user':self.user})).all())
        with self.assertRaises(HTTPException):await save_decision(self.db,self.user,self.cards[0],'interested',uuid4(),0,self.sid)
        await self.db.rollback()
        await mark(self.db,self.user,self.cards[0],False,uuid4())
        self.assertNotIn(self.cards[0],(await self.db.scalars(text(consumed_sql()),{'user':self.user})).all())
    async def test_neutral_consumption_and_ordinary_save_preserve_independent_axes(self):
        from app.discovery.consumption import mark
        from app.discovery.signals import profile_summary
        await mark(self.db,self.user,self.cards[0],True,uuid4())
        await add_favorite(self.cards[0],Profile(id=self.user),self.db)
        data=await favorites(Profile(id=self.user),self.db)
        self.assertTrue(data[0]['watched']);self.assertIsNone(data[0]['decision_kind']);self.assertEqual(await used(self.db,self.user),0)
        await save_decision(self.db,self.user,self.cards[0],'watched_liked',uuid4(),0)
        profile=await profile_summary(self.db,self.user)
        self.assertEqual(profile['activity']['watched_unrated'],0);self.assertEqual(profile['activity']['watched_liked'],1)
        self.assertEqual(len(await favorites(Profile(id=self.user),self.db)),1)

    async def test_ready_session_still_accepts_twenty_distinct_choices(self):
        from app.discovery import store
        from app.discovery.contracts import DiscoveryIntent
        await self.db.execute(text("UPDATE content SET original_language='it'"))
        for c in self.cards:await self.db.execute(text('INSERT INTO movie_details(content_id,runtime_minutes) VALUES(:c,90)'),{'c':c})
        await self.db.commit()
        state=await store.update(self.db,self.user,await store.state(self.db,self.user),DiscoveryIntent(languages=['it'],max_minutes=120).model_dump(mode='json'),[])
        await self.db.commit();session=await guided.start(self.db,self.user,state['feed_revision']);sid=__import__('uuid').UUID(session['id'])
        for i,c in enumerate(self.cards):
            result=await save_decision(self.db,self.user,c,'interested' if i<8 else 'not_now',uuid4(),0,sid)
            if i==8:self.assertEqual(result['guided_session']['status'],'READY')
        self.assertEqual(result['guided_session']['decision_count'],20);self.assertEqual(result['guided_session']['status'],'READY')
        self.assertTrue(result['guided_session']['final_items'])
        self.assertEqual(await self.db.scalar(text('SELECT count(*) FROM discovery_session_decisions WHERE session_id=:sid'),{'sid':sid}),20)
    async def test_unshown_catalog_candidate_can_be_the_first_real_ranked_result(self):
        from app.models.entities import Tag,ContentTag
        a,b=uuid4(),uuid4();self.db.add_all([Tag(id=a,name='TEST_TOPIC_A'),Tag(id=b,name='TEST_TOPIC_B')]);await self.db.flush()
        self.db.add_all([ContentTag(content_id=self.cards[0],tag_id=a),ContentTag(content_id=self.cards[1],tag_id=b),ContentTag(content_id=self.cards[2],tag_id=a),ContentTag(content_id=self.cards[2],tag_id=b)]);await self.db.commit()
        await save_decision(self.db,self.user,self.cards[0],'interested',uuid4(),0,self.sid)
        await save_decision(self.db,self.user,self.cards[1],'interested',uuid4(),0,self.sid)
        row=await guided.read(self.db,self.user,self.sid);_,ranked,_,_=await guided.ranked_candidates(self.db,row)
        self.assertEqual(ranked[0]['id'],str(self.cards[2]));self.assertNotIn(self.cards[2],await self.db.scalars(text('SELECT content_id FROM discovery_session_decisions WHERE session_id=:s'),{'s':self.sid}))
        self.assertEqual((await guided.public(self.db,row))['final_items'],[]) # ranking is not a fabricated ready state
    async def test_a_discard_is_released_on_the_first_new_search(self):
        from app.discovery import store
        from app.discovery.contracts import DiscoveryIntent
        await save_decision(self.db,self.user,self.cards[0],'not_now',uuid4(),0,self.sid)
        state=await store.update(self.db,self.user,await store.state(self.db,self.user),DiscoveryIntent().model_dump(mode='json'),[],reset=True)
        await self.db.commit()
        self.assertIn(self.cards[0],state['candidate_ids'])

    async def test_a_narrower_answer_retains_compatible_evidence_but_reset_does_not(self):
        from app.discovery import store
        from app.discovery.contracts import DiscoveryIntent
        for c in self.cards[:8]:await save_decision(self.db,self.user,c,'interested',uuid4(),0,self.sid)
        for c in self.cards:await self.db.execute(text('INSERT INTO movie_details(content_id,runtime_minutes) VALUES(:c,90)'),{'c':c})
        await self.db.commit()
        previous=await store.state(self.db,self.user)
        state=await store.update(self.db,self.user,previous,DiscoveryIntent(max_minutes=120).model_dump(mode='json'),[])
        await self.db.commit();narrowed=await guided.start(self.db,self.user,state['feed_revision'])
        self.assertEqual(narrowed['decision_count'],8)
        self.assertEqual(await self.db.scalar(text('SELECT count(*) FROM decision_receipts WHERE user_id=:user'),{'user':self.user}),8)
        state=await store.update(self.db,self.user,await store.state(self.db,self.user),state['intent'],[],reset=True)
        await self.db.commit();fresh=await guided.start(self.db,self.user,state['feed_revision'])
        self.assertEqual(fresh['decision_count'],0)

    async def test_for_you_is_stable_and_does_not_invent_recent_or_trending_content(self):
        from app.discovery.curation import for_you
        before=await for_you(self.db,self.user);after=await for_you(self.db,self.user)
        self.assertEqual([c['id'] for c in before['items']],[c['id'] for c in after['items']]);self.assertEqual(len(before['items']),15)
        self.assertFalse(any(c['selection_label'] in ('Uscita nell’ultimo anno','Popolare nel catalogo') for c in before['items']))
        await save_decision(self.db,self.user,__import__('uuid').UUID(before['items'][0]['id']),'not_now',uuid4(),0,self.sid)
        after=await for_you(self.db,self.user)
        self.assertNotIn(before['items'][0]['id'],[c['id'] for c in after['items']])

    async def test_legacy_save_is_only_a_bookmark_and_view_does_not_invent_a_discard(self):
        from app.api.routes.interactions import record_interaction
        from app.schemas import InteractionIn
        user=Profile(id=self.user)
        for kind in ['SAVE','SAVE','VIEW']:
            await record_interaction(InteractionIn(content_id=self.cards[0],interaction_type=kind),user,self.db)
        self.assertEqual(await self.db.scalar(text('SELECT count(*) FROM watchlist WHERE user_id=:u'),{'u':self.user}),1)
        self.assertEqual(await self.db.scalar(text('SELECT count(*) FROM swipes WHERE user_id=:u'),{'u':self.user}),0)
