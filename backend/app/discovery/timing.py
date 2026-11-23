from contextvars import ContextVar
from contextlib import contextmanager
from time import perf_counter
timings=ContextVar('gaas_request_timings',default=None)
request_identity=ContextVar('gaas_request_identity',default='outside_request')
@contextmanager
def span(name):
    started=perf_counter()
    try:yield
    finally:
        record=timings.get()
        if record is not None:record[name]=record.get(name,0)+(perf_counter()-started)*1000
