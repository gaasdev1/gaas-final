"""Frozen before/after oracles. All DB writes use the guarded local fixture."""
import importlib.util,unittest,random,os
from pathlib import Path
from uuid import UUID,uuid4
from datetime import datetime,timezone
from app.discovery.compatibility import CompatibilityIndex
from app.discovery.contracts import DiscoveryIntent,DurablePreferences
from test_compatibility_beta import card,signal
from test_candidate_sessions import CandidateSessionTests
from app.discovery.curation import for_you

def reference(name):
 spec=importlib.util.spec_from_file_location('reference_'+name,Path(__file__).parent/'fixtures'/(name+'_before_fluidita.py'))
 module=importlib.util.module_from_spec(spec);spec.loader.exec_module(module);return module

class CompatibilityEquivalent(unittest.TestCase):
 def test_full_payload_order_and_support_match_reference_with_distinct_tastes(self):
  rng=random.Random(5012);cards=[]
  for i in range(600):
   c=card(str(UUID(int=i+1)),genres=rng.sample(['Drama','Comedy','Action','Animation'],rng.randrange(1,4)),tags=rng.sample(['courtroom','witness','ocean','school','planet'],rng.randrange(4)),minutes=rng.randrange(80,180),year=rng.randrange(1990,2026))
   cards.append(c)
  signals=[signal(c['id'],'watched_disliked' if i%4==0 else 'watched_liked') for i,c in enumerate(cards[:70])]
  decisions=[signal(c['id'],'not_now' if i%3==0 else 'interested') for i,c in enumerate(cards[70:100])]
  for intent in [DiscoveryIntent(),DiscoveryIntent(genres=['Drama'],max_minutes=110),DiscoveryIntent(personalization='explore')]:
   args=(cards,DurablePreferences(favorite_genres=['Drama'],avoid_genres=['Action']),intent,signals,decisions,[c['id'] for c in cards[:10]])
   old=reference('compatibility').CompatibilityIndex(*args);new=CompatibilityIndex(*args)
   self.assertEqual(old.digest,new.digest)
   self.assertEqual(old.order(cards),new.order(cards))
   changed={**cards[0],'genres':['Animation'],'tags':['different']}
   self.assertEqual(old.score(changed),new.score(changed));self.assertEqual(old.support(changed),new.support(changed))

@unittest.skipUnless(os.getenv('GAAS_TEST_POSTGRES')=='1','Guarded local PostgreSQL only')
class CurationEquivalent(unittest.IsolatedAsyncioTestCase):
 async def asyncSetUp(self):await CandidateSessionTests.asyncSetUp(self)
 async def asyncTearDown(self):await CandidateSessionTests.asyncTearDown(self)
 async def test_complete_recommendations_equal_reference_after_interests_and_scarts(self):
  from app.discovery.decisions import save_decision
  for i,kind in [(0,'interested'),(1,'not_now'),(2,'watched_liked')]:
   await save_decision(self.db,self.user,self.cards[i],kind,uuid4(),0,self.sid)
  now=datetime(2026,12,5,tzinfo=timezone.utc)
  old=await reference('curation').for_you(self.db,self.user,'movie',now)
  new=await for_you(self.db,self.user,'movie',now)
  self.assertEqual(old,new)

 async def test_light_bootstrap_returns_only_owned_reference_and_never_computes_ready(self):
  from app.api.routes.discovery import bootstrap
  from app.discovery import guided
  from unittest.mock import patch,AsyncMock
  with patch.object(guided,'current_public',AsyncMock(side_effect=AssertionError('No readiness on the critical card path'))):
   response=await bootstrap(self.user,self.db,include_session=False)
  ref=response['session_reference'];self.assertEqual(ref['id'],str(self.sid))
  self.assertEqual(ref['persisted_status'],'ACTIVE')
  self.assertNotIn('status',ref);self.assertNotIn('readiness',ref);self.assertIsNone(response['guided_session'])
  self.assertIsNone(await guided.current_reference(self.db,self.other,self.state['feed_revision']))
  self.assertIsNone(await guided.current_reference(self.db,self.user,self.state['feed_revision']+1))

 async def test_persisted_result_reference_carries_no_result_or_readiness(self):
  from sqlalchemy import text
  from app.discovery import guided
  for status in ('READY','CHOSEN'):
   final_ids=sorted(self.cards[:2],reverse=True)
   await self.db.execute(text('UPDATE discovery_sessions SET status=:status, final_ids=:final_ids WHERE id=:id'),{'status':status,'id':self.sid,'final_ids':final_ids})
   ref=await guided.current_reference(self.db,self.user,self.state['feed_revision'])
   self.assertEqual(ref['persisted_status'],status)
   self.assertEqual(set(ref),{'id','category','feed_revision','decision_count','persisted_status','proposal_key'})
   self.assertEqual(ref['proposal_key'],','.join(map(str,sorted(final_ids))) if status=='READY' else None)
