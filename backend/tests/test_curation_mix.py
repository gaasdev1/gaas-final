"""Per-te mix only. Database tests use the existing guarded local fixture."""
import unittest,os
from datetime import datetime,timezone
from sqlalchemy import text,event
from app.discovery.curation import mix_selection,for_you

def card(i,pop=1,personal=True):
 return {'id':str(i),'popularity':pop,'affinity':{'score':100-i,'reasons':[],'contributions':[{'source':'declared' if personal else 'catalog','value':1,'reason':'TEST ONLY'}]}}
class MixTests(unittest.TestCase):
 def test_fifteen_unique_and_ten_five_interleaving(self):
  found=mix_selection([card(i) for i in range(60)],0)
  self.assertEqual(len(found),15);self.assertEqual(len({c['id'] for c in found}),15)
  self.assertEqual([c['selection_group'] for c in found],['personalized','personalized','popular']*5)
 def test_same_window_stable_next_window_rotates_high_ranked_pools(self):
  cards=[card(i) for i in range(60)]
  self.assertEqual(mix_selection(cards,10),mix_selection(cards,10));self.assertNotEqual(mix_selection(cards,10),mix_selection(cards,11))
  self.assertTrue(all(int(c['id'])<30 for c in mix_selection(cards,11)))
 def test_missing_popularity_history_and_short_catalogue_are_honest(self):
  found=mix_selection([card(i,0,False) for i in range(7)],0)
  self.assertEqual(len(found),7);self.assertEqual(len({c['id'] for c in found}),7)
  self.assertTrue(all(c['selection_group']=='catalog' for c in found));self.assertFalse(any('Popolare' in c['selection_label'] for c in found))
 def test_popularity_then_personal_score_then_stable_id(self):
  cards=[card(i,pop=10 if i==17 else 1) for i in range(40)]
  self.assertEqual(mix_selection(cards,0)[2]['id'],'17')
 def test_no_inputs_are_mutated_and_match_metadata_is_preserved(self):
  import copy
  source=[card(i) for i in range(40)];before=copy.deepcopy(source)
  result=mix_selection(source,5);self.assertEqual(source,before)
  for selected in result:self.assertEqual(selected['affinity'],source[int(selected['id'])]['affinity'])

@unittest.skipUnless(os.getenv('GAAS_TEST_POSTGRES')=='1','Requires guarded local PostgreSQL')
class CurationDatabaseTests(unittest.IsolatedAsyncioTestCase):
 async def asyncSetUp(self):
  from test_guided import GuidedTests
  self.f=GuidedTests();await self.f.asyncSetUp()
 async def asyncTearDown(self):await self.f.asyncTearDown()
 async def test_owned_consumption_category_and_read_only_selection(self):
  from app.discovery.consumption import mark
  f=self.f;movie=f.cards[0];tv=f.cards[-1]
  await f.db.execute(text("UPDATE content SET type='tv' WHERE id=:c"),{'c':tv});await f.db.commit()
  await mark(f.db,f.user,movie,True,__import__('uuid').uuid4())
  statements=[];capture=lambda conn,cursor,sql,*args:statements.append(sql)
  event.listen(f.engine.sync_engine,'before_cursor_execute',capture)
  try:
   first=await for_you(f.db,f.user,'movie',datetime(2026,11,27,12,tzinfo=timezone.utc))
   again=await for_you(f.db,f.user,'movie',datetime(2026,11,27,13,tzinfo=timezone.utc))
   other=await for_you(f.db,f.other,'movie',datetime(2026,11,27,12,tzinfo=timezone.utc))
   shows=await for_you(f.db,f.user,'tv')
  finally:event.remove(f.engine.sync_engine,'before_cursor_execute',capture)
  self.assertEqual(first,again);self.assertEqual(len(first['items']),15)
  self.assertNotIn(str(movie),[c['id'] for c in first['items']]);self.assertNotIn(str(tv),[c['id'] for c in first['items']])
  # A different owner still has the consumed title in the eligible pool; use a short pool to make membership observable.
  await f.db.execute(text('UPDATE content SET is_adult=true WHERE id<>:c'),{'c':movie});await f.db.commit()
  self.assertEqual([c['id'] for c in (await for_you(f.db,f.other,'movie'))['items']],[str(movie)])
  self.assertTrue(all(c['content_type']=='tv' for c in shows['items']))
  self.assertFalse(any(s.lstrip().upper().startswith(('INSERT','UPDATE','DELETE')) for s in statements))
 async def test_current_interest_is_an_independent_signal_not_a_watched_rating(self):
  f=self.f;await f.send(0,'interested')
  result=await for_you(f.db,f.user,'movie')
  self.assertTrue(any(p['source'].startswith('session_') and p['value']>0 for c in result['items'] for p in c['affinity']['contributions']))
  self.assertEqual(await f.db.scalar(text("SELECT count(*) FROM swipes WHERE decision_kind LIKE 'watched_%'")),0)

 async def test_projection_matches_frozen_full_catalog_selection_and_rich_payload(self):
  from reference_closure_curation import for_you as before
  f=self.f;now=datetime(2026,11,27,12,tzinfo=timezone.utc)
  for category in ['movie','tv']:
   expected=await before(f.db,f.user,category,now)
   actual=await for_you(f.db,f.user,category,now)
   self.assertEqual(actual,expected)
  await f.send(0,'interested')
  self.assertEqual(await for_you(f.db,f.user,'movie',now),await before(f.db,f.user,'movie',now))
