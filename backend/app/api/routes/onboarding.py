from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import current_user
from app.config.beta import require_beta_category
from app.db import get_db
from app.models.entities import Profile, UserPreference
from app.schemas import OnboardingIn

router = APIRouter(prefix="/onboarding", tags=["onboarding"])


@router.post("")
async def save_onboarding(payload: OnboardingIn, user: Profile = Depends(current_user), db: AsyncSession = Depends(get_db)) -> dict:
    if user.onboarding_completed:
        return {"ok": True, "already_completed": True}
    if payload.skip_preferences:
        user.onboarding_completed = True
        await db.commit()
        return {"ok": True}
    selected = [key for key, value in payload.category_weights.items() if value > 0]
    for category in selected:
        require_beta_category(category)
    if not selected:
        raise HTTPException(status_code=422, detail={'code': 'category_required'})
    preferences = await db.scalar(select(UserPreference).where(UserPreference.user_id == user.id))
    if not preferences:
        preferences = UserPreference(user_id=user.id)
        db.add(preferences)

    from app.discovery.genres import genre_id,genre_keys
    if any(genre_keys(a)&genre_keys(b) for a in payload.favorite_genres for b in payload.disliked_genres):
        raise HTTPException(422,detail={'code':'conflicting_genres'})
    genre_weights = {genre_id(genre): 0.7 for genre in payload.favorite_genres}
    genre_weights.update({mood.lower(): 0.7 for mood in payload.preferred_moods})
    genre_weights.update({genre_id(genre): -0.8 for genre in payload.disliked_genres})
    if any(value in payload.preferred_moods for value in ["gemme nascoste", "hidden gems"]):
        genre_weights["mainstream:hidden_gems"] = 1.0
    elif any(value in payload.preferred_moods for value in ["scelte popolari", "mainstream"]):
        genre_weights["mainstream:mainstream"] = 1.0
    else:
        genre_weights["mainstream:mixed"] = 1.0
    preferences.genre_weights = genre_weights
    # Keep historical categories; availability in the beta is a separate concern.
    preferences.preferred_types = list(dict.fromkeys([*(preferences.preferred_types or []), *selected]))
    if payload.platform_ids is not None or any(getattr(payload,k) is not None for k in ('min_year','max_year','min_public_rating')):
        from app.discovery.catalog import vocabulary
        from app.discovery.signals import declared_from_row
        vocab=await vocabulary(db)
        known={p['id'] for p in vocab['platforms']}
        if any(str(value) not in known for value in (payload.platform_ids or [])):
            raise HTTPException(422,detail={'code':'unknown_platform'})
        declared=declared_from_row({'discovery_settings':preferences.discovery_settings,
            'genre_weights':preferences.genre_weights,'preferred_types':preferences.preferred_types},vocab)
        if payload.platform_ids is not None:declared.platform_ids=payload.platform_ids
        for key in ('min_year','max_year','min_public_rating'):setattr(declared,key,getattr(payload,key))
        preferences.discovery_settings=declared.model_dump(mode='json')
    user.onboarding_completed = True
    await db.commit()
    return {"ok": True}


@router.get("/status")
async def onboarding_status(user: Profile = Depends(current_user)) -> dict:
    return {"completed": user.onboarding_completed}
