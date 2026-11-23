from uuid import UUID

from fastapi import APIRouter, Depends
from sqlalchemy import desc, func, not_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import current_user
from app.config.beta import ACTIVE_STORAGE_TYPES
from app.db import get_db
from app.models.entities import Content, Profile, Swipe, UserPreference, Watchlist
from app.recommendation.engine import IntentProfile, compatibility_score, top3_selection, vector_for_content
from app.schemas import ContentOut, RecommendationResult, SessionOut, Top3Out

router = APIRouter(prefix="/top3", tags=["top3"])


async def vault_vector_for_user(db: AsyncSession, user_id) -> dict[str, float]:
    rows = (
        await db.scalars(
            select(Content)
            .join(Watchlist, Watchlist.content_id == Content.id)
            .where(Watchlist.user_id == user_id)
            .limit(50)
        )
    ).all()
    vector: dict[str, float] = {}
    for content in rows:
        for signal, weight in vector_for_content(content).items():
            vector[signal] = round(vector.get(signal, 0.0) + weight, 3)
    return vector


@router.get('/{session_id}')
async def top3(session_id:UUID,user:Profile=Depends(current_user),db:AsyncSession=Depends(get_db)):
    from app.discovery import guided
    await guided.require_ready(db)
    result=await guided.public(db,await guided.read(db,user.id,session_id))
    return {'session':result,'top_3':[{'content':card,'reason':' · '.join(card.get('affinity',{}).get('reasons',[])) or 'Selezione salvata con la versione precedente','rank_type':'session'} for card in result['final_items']]}
