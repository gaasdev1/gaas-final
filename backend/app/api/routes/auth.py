import time
from fastapi import APIRouter, Depends, HTTPException, Response,Header
from fastapi.security import OAuth2PasswordRequestForm

from app.api.deps import oauth2_scheme
from app.config.settings import get_settings
from app.auth.supabase import sign_in, sign_up, supabase_request, redirect_path, get_auth_user
from app.schemas import LoginIn, RegisterIn, TokenOut, RegistrationOut, RefreshIn, RecoveryIn, PasswordIn

router = APIRouter(prefix="/auth", tags=["auth"])


@router.get("/user")
async def verified_identity(token: str = Depends(oauth2_scheme)) -> dict:
    user = await get_auth_user(token)
    return {"id": user["id"]}


@router.post("/recover")
async def recover(payload: RecoveryIn,client:str=Header(default='web',alias='X-GAAS-Client')) -> dict:
    if client not in {'ios','android'} and not get_settings().auth_redirect_url:
        raise HTTPException(status_code=503, detail={"code": "recovery_not_configured"})
    await supabase_request("POST", redirect_path("recover",client), json={"email": payload.email})
    return {"ok": True}


@router.post("/password")
async def update_password(payload: PasswordIn, token: str = Depends(oauth2_scheme)) -> dict:
    await supabase_request("PUT", "user", token=token, json={"password": payload.password})
    return {"ok": True}


def token_from_auth_response(data: dict) -> TokenOut:
    access_token = data.get("access_token")
    if not access_token:
        raise HTTPException(status_code=502, detail={"code": "missing_auth_session"})
    expires_in = data.get("expires_in")
    return TokenOut(access_token=access_token, token_type=data.get("token_type") or "bearer",
                    refresh_token=data.get("refresh_token"), expires_in=expires_in,
                    expires_at=data.get("expires_at") or (int(time.time()) + expires_in if expires_in else None),
                    user_id=(data.get("user") or {}).get("id"))


@router.post("/register", response_model=RegistrationOut)
async def register(payload: RegisterIn,client:str=Header(default='web',alias='X-GAAS-Client')) -> RegistrationOut:
    data = await sign_up(payload.email,payload.password,payload.username,client=client) if client in {'ios','android'} else await sign_up(payload.email,payload.password,payload.username)
    if data.get("access_token"):
        return RegistrationOut(session=token_from_auth_response(data), message="Registrazione completata.")
    return RegistrationOut(requires_email_confirmation=True,
                           message="Controlla la casella email e conferma l'indirizzo, poi torna qui e accedi. Se l'account esiste già, usa Accedi.")


@router.post("/refresh", response_model=TokenOut)
async def refresh(payload: RefreshIn) -> TokenOut:
    return token_from_auth_response(await supabase_request("POST", "token?grant_type=refresh_token", json={"refresh_token": payload.refresh_token}))


@router.post("/logout", status_code=204)
async def logout(token: str = Depends(oauth2_scheme)) -> Response:
    await supabase_request("POST", "logout?scope=local", token=token)
    return Response(status_code=204)


@router.post("/login", response_model=TokenOut)
async def login(payload: LoginIn) -> TokenOut:
    data = await sign_in(payload.email, payload.password)
    return token_from_auth_response(data)


@router.post("/token", response_model=TokenOut)
async def token(form: OAuth2PasswordRequestForm = Depends()) -> TokenOut:
    data = await sign_in(form.username, form.password)
    return token_from_auth_response(data)
