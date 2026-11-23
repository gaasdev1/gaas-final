from uuid import UUID

from fastapi import Depends, HTTPException
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth.supabase import get_auth_user
from app.db import get_db
from app.models.entities import Profile

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/auth/token")

async def verified_user_id(token:str=Depends(oauth2_scheme))->UUID:
    auth_user=await get_auth_user(token)
    try:return UUID(auth_user['id'])
    except (KeyError,ValueError) as exc:raise HTTPException(401,detail='Invalid Supabase token') from exc


async def current_user(token: str = Depends(oauth2_scheme), db: AsyncSession = Depends(get_db)) -> Profile:
    auth_user = await get_auth_user(token)
    try:
        user_id = UUID(auth_user["id"])
    except (KeyError, ValueError) as exc:
        raise HTTPException(status_code=401, detail="Invalid Supabase token") from exc

    profile = await db.get(Profile, user_id)
    if not profile:
        raise HTTPException(status_code=404, detail={"code": "profile_missing"})

    # SQLAlchemy models are regular Python objects; route code can read this transient field.
    profile.email = auth_user.get("email")
    return profile
