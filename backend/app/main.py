from contextlib import asynccontextmanager
from time import perf_counter
import logging
from collections.abc import AsyncIterator

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.exception_handlers import request_validation_exception_handler
from fastapi.responses import JSONResponse
from fastapi.middleware.cors import CORSMiddleware
from app.api.routes import ai_intent, analytics, auth, favorites, feed, ingestion, interactions, onboarding, profile, recommendations, search, sessions, swipes, top3, trending
from app.config.settings import get_settings
from app.db import check_database_connection, create_tables, dispose_engine
from app.api.routes import discovery
from app.discovery.timing import timings,request_identity

settings = get_settings()
_metrics_left=500


@asynccontextmanager
async def lifespan(_: FastAPI) -> AsyncIterator[None]:
    if settings.database_create_tables:
        await create_tables()
    try:
        yield
    finally:
        from app.auth.supabase import close_auth_client
        await close_auth_client()
        await dispose_engine()


app = FastAPI(title="Gaas API", version="0.1.0", lifespan=lifespan)


@app.middleware('http')
async def request_timing(request:Request,call_next):
    global _metrics_left
    started=perf_counter();record={};scope=timings.set(record)
    from uuid import uuid4
    request_id=str(uuid4())
    import re
    client_operation=request.headers.get('X-GAAS-Operation-ID','')
    client_operation=client_operation if re.fullmatch(r'[0-9a-fA-F-]{36}',client_operation) else 'unattributed'
    build=request.headers.get('X-GAAS-Build','')
    build=build if re.fullmatch(r'[a-zA-Z0-9_.-]{1,48}',build) else 'unknown'
    identity_scope=request_identity.set(request_id)
    try:response=await call_next(request)
    except Exception as error:
        if _metrics_left>0:
            _metrics_left-=1
            logging.getLogger('uvicorn.error').warning('GAAS_REQUEST_FAILURE request=%s client_operation=%s build=%s route=%s class=%s',request_id,client_operation,build,getattr(request.scope.get('route'),'path','unmatched'),type(error).__name__)
        raise
    finally:timings.reset(scope);request_identity.reset(identity_scope)
    duration=(perf_counter()-started)*1000
    response.headers['X-GAAS-Request-ID']=request_id
    response.headers['X-GAAS-Query-Count']=str(record.get('query_count',0))
    response.headers['Server-Timing']=','.join([f'app;dur={duration:.1f}',*[f'{name};dur={value:.1f}' for name,value in record.items() if name!='query_count']])
    if request.url.path.startswith(('/discovery/','/sessions','/swipes')) or request.url.path in {'/profile','/profile/taste','/interaction','/auth/refresh','/auth/login','/auth/logout','/onboarding'}:
        route=getattr(request.scope.get('route'),'path',request.url.path)
        if _metrics_left<=0:return response
        _metrics_left-=1
        logging.getLogger('uvicorn.error').info('GAAS_METRIC request=%s client_operation=%s build=%s %s %s HTTP %s %.1fms phases=%s',request_id,client_operation,build,request.method,route,response.status_code,duration,{name:round(value,1) for name,value in record.items()})
    return response


@app.exception_handler(RequestValidationError)
async def validation_error(request: Request, error: RequestValidationError):
    if request.url.path.startswith(("/auth/","/discovery/")):
        return JSONResponse(status_code=422, content={"detail": {"code": "invalid_input", "fields": [str(item["loc"][-1]) for item in error.errors()]}})
    return await request_validation_exception_handler(request, error)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=['Server-Timing','X-GAAS-Request-ID','X-GAAS-Query-Count'],
)


@app.get("/health")
async def health() -> dict:
    return {"ok": True, "service": "gaas"}


@app.get("/health/db")
async def health_db() -> dict:
    return {"ok": await check_database_connection(), "service": "postgres"}


app.include_router(auth.router)
app.include_router(discovery.router)
app.include_router(onboarding.router)
app.include_router(feed.router)
app.include_router(swipes.router)
app.include_router(recommendations.router)
app.include_router(sessions.router)
app.include_router(interactions.router)
app.include_router(top3.router)
app.include_router(search.router)
app.include_router(favorites.router)
app.include_router(trending.router)
app.include_router(profile.router)
app.include_router(ingestion.router)
app.include_router(analytics.router)
app.include_router(ai_intent.router)
