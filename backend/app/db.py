from collections.abc import AsyncGenerator
import ssl
from pathlib import Path
from uuid import uuid4
from urllib.parse import parse_qsl, urlencode, urlparse, urlunparse

from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.pool import NullPool
from sqlalchemy.engine import make_url
from app.config.settings import get_settings
from app.models.base import Base

settings = get_settings()


def async_database_url(url: str) -> str:
    if url.startswith("postgresql+asyncpg://"):
        return url
    if url.startswith("postgresql://"):
        return url.replace("postgresql://", "postgresql+asyncpg://", 1)
    return url


def with_asyncpg_options(url: str) -> str:
    async_url = async_database_url(url)
    if not uses_transaction_pooler(async_url):
        return async_url
    parsed = urlparse(async_url)
    query = dict(parse_qsl(parsed.query, keep_blank_values=True))
    # SQLAlchemy's asyncpg dialect has its own prepared statement cache.
    # Supabase's transaction pooler/PgBouncer needs it disabled in addition to
    # asyncpg's lower-level statement cache.
    query.setdefault("prepared_statement_cache_size", "0")
    return urlunparse(parsed._replace(query=urlencode(query)))


def is_supabase_url(url: str) -> bool:
    host = urlparse(url.replace("postgresql+asyncpg://", "postgresql://", 1)).hostname or ""
    return host.endswith(".supabase.co") or "pooler.supabase.com" in host


def uses_transaction_pooler(url: str) -> bool:
    parsed = urlparse(url.replace("postgresql+asyncpg://", "postgresql://", 1))
    host = parsed.hostname or ""
    return parsed.port == 6543


def effective_database_url(url: str, mode: str) -> str:
    parsed=make_url(url)
    if mode=='session':
        if not parsed.host or 'pooler.supabase.com' not in parsed.host or parsed.port not in (5432,6543):
            raise ValueError('Session mode requires a verified shared pooler endpoint')
        return parsed.set(port=5432).render_as_string(hide_password=False)
    return url


def engine_connect_args(url: str | None = None) -> dict:
    args: dict = {}
    url = url or settings.database_url
    if settings.database_ssl or is_supabase_url(url):
        if settings.database_ssl_verify:
            ca_file=settings.database_ssl_ca_file or None
            if ca_file is None and is_supabase_url(url):
                ca_file=str(Path(__file__).resolve().parents[1]/'certs'/'supabase-root-2021.crt')
            # Application-scoped trust only; missing/invalid CA fails closed.
            context=ssl.create_default_context(cafile=ca_file)
            context.check_hostname=True
            context.verify_mode=ssl.CERT_REQUIRED
            args["ssl"] = context
        else:
            ssl_context = ssl.create_default_context()
            ssl_context.check_hostname = False
            ssl_context.verify_mode = ssl.CERT_NONE
            args["ssl"] = ssl_context
    if settings.database_statement_cache_size is not None:
        args["statement_cache_size"] = settings.database_statement_cache_size
    elif uses_transaction_pooler(url):
        # Supabase transaction pooler can invalidate prepared statements between pooled connections.
        args["statement_cache_size"] = 0
        args["prepared_statement_name_func"] = lambda: f"__asyncpg_{uuid4()}__"
    return args


engine_url=effective_database_url(settings.database_url,settings.database_connection_mode)

engine_kwargs = {
    "echo": settings.database_echo,
    "hide_parameters": True,
    "pool_pre_ping": True,
    "connect_args": engine_connect_args(engine_url),
}

if uses_transaction_pooler(engine_url):
    engine_kwargs["poolclass"] = NullPool
else:
    engine_kwargs["pool_size"] = settings.database_pool_size
    engine_kwargs["max_overflow"] = settings.database_max_overflow
    engine_kwargs["pool_recycle"] = settings.database_pool_recycle_seconds


engine = create_async_engine(
    with_asyncpg_options(engine_url),
    **engine_kwargs,
)
from sqlalchemy import event
from time import perf_counter
from app.discovery.timing import timings
@event.listens_for(engine.sync_engine,'before_cursor_execute')
def query_start(conn,cursor,statement,parameters,context,executemany):
    context._gaas_started=perf_counter()
    record=timings.get()
    if record is not None:record['query_count']=record.get('query_count',0)+1
@event.listens_for(engine.sync_engine,'after_cursor_execute')
def query_end(conn,cursor,statement,parameters,context,executemany):
    record=timings.get()
    if record is not None:record['db']=record.get('db',0)+(perf_counter()-context._gaas_started)*1000
@event.listens_for(engine.sync_engine,'do_connect')
def connect_start(dialect,connection_record,cargs,cparams):
    connection_record.info['_gaas_connect_started']=perf_counter()
@event.listens_for(engine.sync_engine,'connect')
def connect_end(connection,connection_record):
    record=timings.get();started=connection_record.info.pop('_gaas_connect_started',None)
    if record is not None and started is not None:record['db_connect']=record.get('db_connect',0)+(perf_counter()-started)*1000

@event.listens_for(engine.sync_engine,'checkout')
def connection_acquired(connection,connection_record,proxy):
    record=timings.get()
    if record is not None:record['db_acquisitions']=record.get('db_acquisitions',0)+1

from sqlalchemy.orm import Session
@event.listens_for(Session,'after_transaction_create')
def transaction_start(session,transaction):
    if transaction.parent is None:transaction._gaas_started=perf_counter()
@event.listens_for(Session,'after_transaction_end')
def transaction_end(session,transaction):
    if transaction.parent is not None:return
    session.info.pop('gaas_preferences',None);session.info.pop('gaas_derived',None);session.info.pop('gaas_vocabulary',None)
    record=timings.get();started=getattr(transaction,'_gaas_started',None)
    if record is not None and started is not None:record['db_transaction']=record.get('db_transaction',0)+(perf_counter()-started)*1000

class MeasuredSession(AsyncSession):
    async def _measure_acquire(self):
        if not self.in_transaction():
            from app.discovery.timing import span
            with span('db_acquire'):await self.connection()
    async def execute(self,*args,**kwargs):
        await self._measure_acquire();return await super().execute(*args,**kwargs)
    async def scalar(self,*args,**kwargs):
        await self._measure_acquire();return await super().scalar(*args,**kwargs)
    async def scalars(self,*args,**kwargs):
        await self._measure_acquire();return await super().scalars(*args,**kwargs)
    async def get(self,*args,**kwargs):
        await self._measure_acquire();return await super().get(*args,**kwargs)
    async def commit(self):
        from app.discovery.timing import span
        with span('db_commit'):return await super().commit()

SessionLocal = async_sessionmaker(engine, class_=MeasuredSession, expire_on_commit=False)


async def get_db() -> AsyncGenerator[AsyncSession, None]:
    async with SessionLocal() as session:
        yield session


async def create_tables() -> None:
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)


async def check_database_connection() -> bool:
    async with engine.connect() as conn:
        result = await conn.execute(text("select 1"))
        return result.scalar_one() == 1


async def dispose_engine() -> None:
    await engine.dispose()
