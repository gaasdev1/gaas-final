"""Bounded pure computation. Never pass a database session to the worker."""
import asyncio
from weakref import WeakKeyDictionary
from app.discovery.timing import span

_slots=WeakKeyDictionary()

async def run_snapshot(calculate):
    loop=asyncio.get_running_loop()
    gate=_slots.setdefault(loop,asyncio.Semaphore(2))
    with span('compute_wait'):await gate.acquire()
    task=asyncio.create_task(asyncio.to_thread(calculate))
    # Cancellation must not free a slot while its underlying thread still runs.
    def finished(done):
        gate.release()
        if not done.cancelled():done.exception()
    task.add_done_callback(finished)
    return await asyncio.shield(task)
