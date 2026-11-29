"""Frozen pre-sprint algorithms used as independent equivalence oracles."""
import hashlib
from uuid import UUID
from sqlalchemy import text
from fastapi import HTTPException
from app.discovery.ranking import MOOD_GENRES,hard_match
from app.discovery.genres import genre_keys
from app.recommendation.engine import IntentProfile,compatibility_score
from app.discovery.catalog import catalog_cards
from app.discovery.contracts import DiscoveryIntent
from app.discovery.store import state,decision_status,effective_intent,preferences
from app.config.settings import get_settings

def reference_order_candidates(entries, intent, preference, seed, seen=(), learned=None):
    """entries=(ORM content, card). Returns a stable, diverse list of internal IDs."""
    seen = set(map(str, seen)); learned = learned or {}
    mood_genres = set().union(*(MOOD_GENRES[mood] for mood in intent.moods)) if intent.moods else set()
    scored = []
    for content, card in entries:
        signals = [*intent.genres, *mood_genres]
        base = compatibility_score(content, preference, IntentProfile(tags=tuple(signals))).compatibility_score
        genres = {g.casefold() for g in card.get('genres', [])}
        genre_aliases=set().union(*(genre_keys(g) for g in genres)) if genres else set()
        mood_aliases=set().union(*(genre_keys(g) for g in mood_genres)) if mood_genres else set()
        base += 12 * bool(genre_aliases.intersection(mood_aliases))
        base += sum(learned.get(g, 0) for g in genre_aliases)
        if intent.popularity == 'less_known': base -= min(30, float(card.get('popularity', 0)) / 8)
        elif intent.popularity == 'popular': base += min(15, float(card.get('popularity', 0)) / 10)
        base -= 30 * (str(card['id']) in seen)
        tie = hashlib.sha256(f'{seed}:{card["id"]}'.encode()).hexdigest()
        scored.append((base, tie, card))
    scored.sort(key=lambda entry: (-entry[0], entry[1]))
    result = []; recent_genres = []; recent_titles = []
    while scored:
        exploration = len(result) % 5 == 4
        window = scored if exploration else scored[:30]
        def priority(entry):
            score, tie, card = entry
            lead = (card.get('genres') or [''])[0]
            franchise = card['title'].split(':')[0].casefold()
            penalty = 18 * recent_genres[-3:].count(lead) + 30 * recent_titles[-4:].count(franchise)
            return ((-int(tie, 16)) if exploration else score - penalty, tie)
        chosen = max(window, key=priority); scored.remove(chosen)
        card = chosen[2]; result.append(str(card['id']))
        recent_genres.append((card.get('genres') or [''])[0]); recent_titles.append(card['title'].split(':')[0].casefold())
    return result


async def reference_page(db,user_id,revision,offset=0,limit=20,row=None):
    row=row or await state(db,user_id,commit=False)
    if revision != row['feed_revision']:
        raise HTTPException(409,detail={'code':'stale_feed','message':'La ricerca è cambiata. Le vecchie pagine non sono più valide.'})
    candidates=row['candidate_ids']; output=[]; position=offset
    statuses=await decision_status(db,user_id)
    decided={key for key,value in statuses.items() if value['excluded']}
    intent=effective_intent(DiscoveryIntent.model_validate(row['intent']),await preferences(db,user_id)); s=get_settings()
    while position<len(candidates) and len(output)<limit:
        chunk=candidates[position:position+limit]; entries={card['id']:card for _,card in await catalog_cards(db,chunk)}
        for value in chunk:
            position+=1; card=entries.get(str(value))
            if card and str(value) not in decided and hard_match(card,intent,s.discovery_region,s.discovery_availability_max_days):
                reasons=[]
                if intent.max_minutes: reasons.append(f"Durata verificata: massimo {intent.max_minutes} minuti"+(' per episodio' if intent.category=='tv' else ''))
                if intent.platform_required: reasons.append(f'Disponibilità memorizzata per {s.discovery_region}, nella modalità richiesta')
                if intent.moods: reasons.append('Mood interpretato con euristica generi-v1: '+', '.join(intent.moods))
                card['ai_reason']='. '.join(reasons) or 'Proposta dal catalogo, ordinata usando preferenze ed esplorazione.'
                card['explanation_source']='discovery-v1'
                card['decision_version']=statuses.get(card['id'],{}).get('decision_version',0)
                output.append(card)
            if len(output)==limit: break
    new_seen=list(dict.fromkeys([*row['seen_ids'],*[UUID(card['id']) for card in output]]))[-10000:]
    await db.execute(text('UPDATE discovery_states SET seen_ids=:seen WHERE user_id=:user AND feed_revision=:revision'),{'seen':new_seen,'user':user_id,'revision':revision})
    await db.commit()
    return {'items':output,'revision':revision,'next_offset':position if position<len(candidates) else None,'candidate_count':len(candidates),
      'empty_reason':None if output else ('availability_not_verified' if intent.platform_required else 'filters_too_restrictive' if any([intent.genres,intent.exclude_genres,intent.max_minutes,intent.moods,intent.languages]) else 'catalog_exhausted'),
      'region':s.discovery_region,'language':s.discovery_language,'mood_mapping':'genres-v1','exploration_share':0.2}