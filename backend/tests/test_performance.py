import os,random,unittest
from types import SimpleNamespace
from uuid import UUID
from sqlalchemy import text,event
from app.discovery import ranking,adaptive,store
from app.discovery.contracts import DiscoveryIntent,DurablePreferences
from performance_reference import reference_order_candidates,reference_page

class RankingPerformanceTests(unittest.TestCase):
    def test_exploration_heap_preserves_complete_order_across_seeds_and_preferences(self):
        rng=random.Random(9107);entries=[]
        for i in range(300):
            card={'id':str(UUID(int=i+1)),'title':('Saga: ' if i%3==0 else 'Title ')+str(i),
              'genres':rng.sample(['Comedy','Drama','Animation','Action'],2),'tags':['journey'],
              'popularity':rng.randrange(100),'rating':rng.randrange(11),'content_type':'movie'}
            entries.append((SimpleNamespace(**card,moods=[]),card))
        for seed in range(10):
            for popularity in ['any','less_known','popular']:
                intent=DiscoveryIntent(popularity=popularity,moods=['leggero'])
                prefs=SimpleNamespace(genre_weights={'comedy':4},preferred_types=['movie'])
                args=(entries,intent,prefs,seed,[entries[0][1]['id']],{'comedy':2})
                self.assertEqual(ranking.order_candidates(*args),reference_order_candidates(*args))

    def test_precomputed_features_preserve_scores_explanations_and_readiness(self):
        cards=[{'id':str(UUID(int=i+1)),'title':str(i),'genres':['Drama'],'tags':['journey'],
          'content_type':'movie','runtime_minutes':90+i,'release_year':2000,'language':'it'} for i in range(25)]
        decisions=[{'content_id':c['id'],'decision_kind':'interested' if i<3 else 'not_now'} for i,c in enumerate(cards[:8])]
        intent=DiscoveryIntent();prefs=DurablePreferences();features={c['id']:adaptive.features(c) for c in cards}
        before=adaptive.rank(cards,prefs,{},intent,decisions,'seed')
        after=adaptive.rank(cards,prefs,{},intent,decisions,'seed',feature_by_id=features)
        self.assertEqual(before,after)
        self.assertEqual(adaptive.readiness(decisions,cards,before,intent),adaptive.readiness(decisions,cards,after,intent,feature_by_id=features))

class GuidedSnapshotPerformanceTests(unittest.IsolatedAsyncioTestCase):
    async def test_confirmation_reuses_effective_intent_with_identical_public_result(self):
        from datetime import datetime, timezone
        from unittest.mock import AsyncMock, patch
        from app.discovery import guided

        instant=datetime(2026,12,15,tzinfo=timezone.utc)
        policy=adaptive.Policy(compatibility_version='compatibility-v2')
        user,session_id,content_id=map(UUID,['00000000-0000-4000-8000-000000000001',
          '00000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000003'])
        base_intent=DiscoveryIntent()
        prefs=DurablePreferences(min_year=1990,max_year=2010,blocked_genres=['Horror'])
        expected=store.effective_intent(base_intent,prefs)
        ranked=[{'id':str(content_id),'affinity':{'reasons':[]}}]
        card={'id':str(content_id),'title':'TEST ONLY','image_url':'https://example.com/poster.jpg'}
        for ready in (False,True):
            with self.subTest(ready=ready):
                row={'id':session_id,'user_id':user,'category':'movie','feed_revision':1,'intent':base_intent.model_dump(),
                     'updated_at':instant,'result_kind':None,'status':'ACTIVE','final_ids':[],'chosen_content_id':None,
                     '_validated_at':instant,'_excluded_ids':[],'_current_revision':1,'_features':{}}
                updated={**row,'status':'READY' if ready else 'ACTIVE','final_ids':[content_id] if ready else [],'_decision_count':3}
                db=SimpleNamespace(execute=AsyncMock(return_value=SimpleNamespace(mappings=lambda:SimpleNamespace(one=lambda:updated))))
                progress={'ready':ready,'top_ids':[str(content_id)],'supported_proposal_ids':[str(content_id)]}
                with (patch.object(guided,'current_policy',return_value=policy),
                      patch.object(guided,'ranked_candidates',new_callable=AsyncMock,return_value=([card],ranked,[],expected)),
                      patch.object(adaptive,'readiness',return_value=progress),
                      patch.object(store,'preferences',new_callable=AsyncMock,return_value=prefs) as preferences,
                      patch.object(guided,'catalog_cards',new_callable=AsyncMock,return_value=[(None,dict(card))]),
                      patch.object(guided,'hard_match',side_effect=lambda card,intent,*_:intent==expected)):
                    selected=await guided.select_final(db,row)
                    old_snapshot={key:value for key,value in selected.items() if key!='_effective_intent'}
                    before=await guided.public(db,old_snapshot)
                    preferences.assert_awaited_once_with(db,user)
                    preferences.reset_mock()
                    after=await guided.public(db,selected)
                    preferences.assert_not_awaited()
                    self.assertEqual(before,after)
                    self.assertEqual(after['presentable'],ready)


@unittest.skipUnless(os.getenv('GAAS_TEST_POSTGRES')=='1','Requires guarded local PostgreSQL')
class FeedPerformanceTests(unittest.IsolatedAsyncioTestCase):
    async def test_excluded_batches_preserve_cursor_cards_and_seen_with_fewer_reads(self):
        from test_guided import GuidedTests
        fixture=GuidedTests();await fixture.asyncSetUp()
        try:
            db=fixture.db
            for key in fixture.cards[:15]:
                await db.execute(text("INSERT INTO swipes(id,user_id,content_id,action,decision_kind) VALUES(gen_random_uuid(),:user,:id,'like','interested')"),{'user':fixture.user,'id':key})
            await db.commit()
            row={**fixture.state,'candidate_ids':fixture.cards};queries=[]
            capture=lambda conn,cursor,sql,*args:queries.append(sql)
            event.listen(fixture.engine.sync_engine,'before_cursor_execute',capture)
            try:
                for offset,limit in [(0,2),(0,20),(16,2),(20,2)]:
                    queries.clear();before=await reference_page(db,fixture.user,row['feed_revision'],offset,limit,row);old=len(queries)
                    queries.clear();after=await store.page(db,fixture.user,row['feed_revision'],offset,limit,row);new=len(queries)
                    self.assertEqual(before,after)
                    if offset==0 and limit==2:self.assertLess(new,old)
                    self.assertLessEqual(new,old)
            finally:event.remove(fixture.engine.sync_engine,'before_cursor_execute',capture)
        finally:await fixture.asyncTearDown()

