from uuid import UUID
from typing import Literal
from pydantic import BaseModel, ValidationError
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.exc import IntegrityError

from app.api.deps import current_user, oauth2_scheme,verified_user_id
from app.auth.supabase import get_auth_user
from app.db import get_db
from app.models.entities import Profile, UserPreference

router = APIRouter(prefix="/profile", tags=["profile"])

class AvatarChoice(BaseModel):
    avatar_id: Literal['astronaut', 'detective', 'robot', 'dragon', 'explorer', 'popcorn']

@router.put('/avatar')
async def change_avatar(body: AvatarChoice, user: Profile = Depends(current_user), db: AsyncSession = Depends(get_db)) -> dict:
    # Existing profile column; never accepts another owner or an arbitrary URL.
    user.avatar_url = 'gaas-avatar:' + body.avatar_id
    await db.commit()
    return {'ok': True, 'avatar_id': body.avatar_id}


@router.post("/ensure")
async def ensure_profile(token: str = Depends(oauth2_scheme), db: AsyncSession = Depends(get_db)) -> dict:
    auth_user = await get_auth_user(token)
    user_id = UUID(auth_user["id"])
    metadata = auth_user.get("user_metadata") or {}
    try:
        await db.execute(insert(Profile).values(id=user_id, username=metadata.get("username"),
                         display_name=metadata.get("display_name") or metadata.get("username"))
                         .on_conflict_do_nothing(index_elements=["id"]))
        await db.commit()
    except IntegrityError as exc:
        await db.rollback()
        raise HTTPException(status_code=409, detail={"code": "profile_conflict"}) from exc
    return {"ok": True}


@router.get("")
async def profile(user: Profile = Depends(current_user),db:AsyncSession=Depends(get_db),include_discovery:bool=False) -> dict:
    result = {
        "id": user.id,
        "username": user.username or user.display_name,
        "email": getattr(user, "email", None),
        "onboarding_completed": user.onboarding_completed,
        "profile_image": user.avatar_url,
    }
    if include_discovery and user.onboarding_completed:
        from app.api.routes.discovery import bootstrap
        from sqlalchemy.exc import SQLAlchemyError
        try:
            from app.discovery.timing import span
            with span('bootstrap'):result['discovery_bootstrap']=await bootstrap(user.id,db,include_session=False)
        except (HTTPException,SQLAlchemyError,TimeoutError,ValidationError) as error:
            await db.rollback()
            __import__('logging').getLogger('uvicorn.error').warning('GAAS_BOOTSTRAP_UNAVAILABLE class=%s',type(error).__name__)
            result['discovery_bootstrap_error']=True
    return result



@router.get("/taste")
async def taste(user_id: UUID = Depends(verified_user_id), db: AsyncSession = Depends(get_db)) -> dict:
    from app.discovery.signals import profile_summary
    return await profile_summary(db,user_id)
