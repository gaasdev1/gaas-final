"""Search-local result refusals; no decision, taste update or schema change."""
from uuid import UUID
from fastapi import HTTPException
from sqlalchemy import text


def excluded_proposals(cards, intent):
    """Use the same canonical identity as Match to exclude catalog duplicates."""
    from app.discovery.candidate_support import identity
    ids=set(map(str,intent.rejected_proposal_ids))
    if not ids:return set()
    identities={identity(card) for card in cards if str(card['id']) in ids}
    return ids|{str(card['id']) for card in cards if identity(card) in identities}


async def preserve_rejections(db,user,previous,intent,*,refresh=False,clear=False):
    from app.discovery.contracts import DiscoveryIntent
    old=DiscoveryIntent.model_validate(previous['intent'])
    # Ignore client/model attempts to supply or erase this server-owned field.
    ids=[] if clear or old.category!=intent.category else list(old.rejected_proposal_ids)
    if refresh and old.category==intent.category:
        # Same lock order as decisions and Chat. Caller owns the transaction.
        await db.execute(text('SELECT id FROM profiles WHERE id=:user FOR UPDATE'),{'user':user})
        result=(await db.execute(text("""SELECT final_ids FROM discovery_sessions
          WHERE user_id=:user AND feed_revision=:revision AND category=:category
            AND status IN ('READY','CHOSEN') ORDER BY created_at DESC LIMIT 1 FOR UPDATE"""),
          {'user':user,'revision':previous['feed_revision'],'category':intent.category})).mappings().first()
        if result:ids.extend(result['final_ids'])
    ids=list(dict.fromkeys(UUID(str(value)) for value in ids))
    if len(ids)>200:
        raise HTTPException(409,detail={'code':'proposal_exclusions_full',
          'message':'Hai esplorato molte alternative. Avvia una nuova ricerca o cambia categoria.'})
    intent.rejected_proposal_ids=ids
    return intent
