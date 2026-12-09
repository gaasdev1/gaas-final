"""Read snapshot CPU never occupies a DB slot or receives an AsyncSession."""
import asyncio,os,unittest,threading
from unittest.mock import patch
from sqlalchemy import text,event
from sqlalchemy.ext.asyncio import create_async_engine,async_sessionmaker
from test_candidate_sessions import CandidateSessionTests
from discovery_database import TEST_URL
from app.discovery import guided
from app.api.routes.sessions import get_session
from app.discovery.compute import run_snapshot

class WorkerTests(unittest.IsolatedAsyncioTestCase):
 async def test_pure_worker_leaves_event_loop_responsive(self):
  entered=threading.Event();release=threading.Event()
  def calculate():entered.set();release.wait(3);return threading.get_ident()
  task=asyncio.create_task(run_snapshot(calculate))
  try:
   for _ in range(100):
    if entered.is_set():break
    await asyncio.sleep(.005)
   self.assertTrue(entered.is_set());await asyncio.wait_for(asyncio.sleep(.01),.2)
  finally:release.set()
  self.assertNotEqual(await task,threading.get_ident())

 async def test_cancelled_observers_do_not_allow_unbounded_workers(self):
  gates=[threading.Event(),threading.Event()];entered=[threading.Event(),threading.Event()];third_entered=threading.Event()
  def block(i):entered[i].set();gates[i].wait(3);return i
  first=asyncio.create_task(run_snapshot(lambda:block(0)));second=asyncio.create_task(run_snapshot(lambda:block(1)))
  third=None
  try:
   for _ in range(100):
    if all(e.is_set() for e in entered):break
    await asyncio.sleep(.005)
   self.assertTrue(all(e.is_set() for e in entered))
   first.cancel();second.cancel()
   for t in [first,second]:
    with self.assertRaises(asyncio.CancelledError):await t
   third=asyncio.create_task(run_snapshot(lambda:(third_entered.set(),3)[1]));await asyncio.sleep(.03)
   self.assertFalse(third_entered.is_set())
   gates[0].set();self.assertEqual(await asyncio.wait_for(third,1),3)
  finally:
   for gate in gates:gate.set()

@unittest.skipUnless(os.getenv('GAAS_TEST_POSTGRES')=='1','Guarded disposable PostgreSQL only')
class ReadComputeTests(unittest.IsolatedAsyncioTestCase):
 async def asyncSetUp(self):
  await CandidateSessionTests.asyncSetUp(self)
  await CandidateSessionTests.reach_ready(self)
  await self.db.close();await self.engine.dispose()
  self.engine=create_async_engine(TEST_URL,pool_size=1,max_overflow=0,pool_timeout=.5)
  self.sessions=async_sessionmaker(self.engine,expire_on_commit=False);self.db=self.sessions()
 async def asyncTearDown(self):await CandidateSessionTests.asyncTearDown(self)
 send=CandidateSessionTests.send

 async def test_route_releases_only_connection_before_cpu_and_returns_equivalent_result(self):
  baseline=await guided.public(self.db,await guided.read(self.db,self.user,self.sid,snapshot=True));await self.db.rollback()
  entered=asyncio.Event();release=asyncio.Event()
  async def delayed(calculate):
   self.assertFalse(self.db.in_transaction());self.assertNotIn('db',calculate.__code__.co_freevars)
   entered.set();await release.wait();return calculate()
  with patch('app.discovery.compute.run_snapshot',side_effect=delayed):
   task=asyncio.create_task(get_session(self.sid,self.user,self.db))
   try:
    await asyncio.wait_for(entered.wait(),3)
    async with self.sessions() as other:self.assertEqual(await asyncio.wait_for(other.scalar(text('SELECT 1')),1),1)
   finally:release.set()
   result=await task
  for view in [baseline,result]:view.pop('validated_at',None)
  self.assertEqual(result,baseline);self.assertFalse(self.db.in_transaction())

 async def test_cancellation_after_snapshot_has_no_write_or_late_application(self):
  entered=asyncio.Event();release=asyncio.Event()
  async def delayed(calculate):entered.set();await release.wait();return calculate()
  async with self.sessions() as other:before=await other.scalar(text('SELECT count(*) FROM decision_receipts'))
  with patch('app.discovery.compute.run_snapshot',side_effect=delayed):
   task=asyncio.create_task(get_session(self.sid,self.user,self.db));await asyncio.wait_for(entered.wait(),3)
   task.cancel()
   with self.assertRaises(asyncio.CancelledError):await task
  self.assertFalse(self.db.in_transaction())
  async with self.sessions() as other:self.assertEqual(await other.scalar(text('SELECT count(*) FROM decision_receipts')),before)

 async def test_read_route_is_owned_and_read_only(self):
  from fastapi import HTTPException
  with self.assertRaises(HTTPException) as error:await get_session(self.sid,self.other,self.db)
  self.assertEqual(error.exception.status_code,404);await self.db.rollback()
  with self.assertRaises(ValueError):
   await guided.ranked_candidates(self.db,{'_pending_decision':('TEST ONLY',)},release_read=True)
