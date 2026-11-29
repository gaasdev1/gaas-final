from typing import Any
from urllib.parse import urlencode

import httpx
from fastapi import HTTPException

from app.config.settings import get_settings
from app.discovery.timing import span
_auth_client=None

async def close_auth_client():
    global _auth_client
    if _auth_client is not None:await _auth_client.aclose();_auth_client=None

def auth_client():
    global _auth_client
    if _auth_client is None or _auth_client.is_closed:
        _auth_client=httpx.AsyncClient(timeout=get_settings().supabase_auth_timeout_seconds,limits=httpx.Limits(max_connections=20,max_keepalive_connections=10))
    return _auth_client


def supabase_api_key() -> str:
    settings = get_settings()
    key = settings.supabase_publishable_key or settings.supabase_anon_key
    if not settings.supabase_url or not key:
        raise HTTPException(status_code=500, detail="Supabase Auth is not configured")
    return key


def auth_url(path: str) -> str:
    settings = get_settings()
    if not settings.supabase_url:
        raise HTTPException(status_code=500, detail="Supabase URL is not configured")
    return f"{settings.supabase_url.rstrip('/')}/auth/v1/{path.lstrip('/')}"


async def supabase_request(method: str, path: str, *, token: str | None = None, json: dict | None = None) -> dict[str, Any]:
    settings = get_settings()
    key = supabase_api_key()
    headers = {"apikey": key}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    try:
        with span('auth'):
            client=auth_client()
            response = await client.request(method, auth_url(path), headers=headers, json=json)
    except httpx.TimeoutException as exc:
        raise HTTPException(status_code=504, detail={"code": "auth_timeout"}) from exc
    except httpx.RequestError as exc:
        raise HTTPException(status_code=503, detail={"code": "auth_unavailable"}) from exc
    if response.status_code >= 400:
        payload = response.json() if response.headers.get("content-type", "").startswith("application/json") else {}
        # Return stable error codes, never upstream HTML, credentials or raw diagnostics.
        code = payload.get("error_code") or payload.get("code") or "auth_request_failed"
        raise HTTPException(status_code=response.status_code, detail={"code": code})
    return response.json() if response.content else {}


async def sign_up(email: str, password: str, username: str,client: str = "web") -> dict[str, Any]:
    return await supabase_request(
        "POST",
        redirect_path("signup",client),
        json={"email": email, "password": password, "data": {"display_name": username, "username": username}},
    )


def redirect_path(path: str,client: str='web') -> str:
    settings=get_settings()
    redirect=settings.auth_native_redirect_url if client in {'ios','android'} else settings.auth_redirect_url
    if client in {'ios','android'} and not redirect:raise HTTPException(503,detail={'code':'native_auth_not_configured'})
    return f"{path}?{urlencode({'redirect_to': redirect})}" if redirect else path


async def sign_in(email: str, password: str) -> dict[str, Any]:
    return await supabase_request(
        "POST",
        "token?grant_type=password",
        json={"email": email, "password": password},
    )


async def get_auth_user(token: str) -> dict[str, Any]:
    try:
        return await supabase_request("GET", "user", token=token)
    except HTTPException as exc:
        if exc.status_code in {400, 401, 403}:
            raise HTTPException(status_code=401, detail={"code": "invalid_session"}) from exc
        raise
