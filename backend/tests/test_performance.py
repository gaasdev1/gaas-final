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

