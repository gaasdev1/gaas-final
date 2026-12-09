"""Hard constraints first; deterministic ranking reuses the existing signal engine.

Mood map v1 is a documented heuristic over catalog genres, never an emotional fact.
One item in every five is an exploration pick. No provider/model calls here.
"""
import hashlib
import heapq
from datetime import date, datetime, timezone, timedelta
from app.discovery.contracts import DiscoveryIntent
from app.recommendation.engine import IntentProfile, compatibility_score
from app.discovery.genres import genre_keys

MOOD_MAP_VERSION = 'genres-v1'
MOOD_GENRES = {
    'leggero': {'comedy', 'commedia', 'family', 'famiglia', 'animation', 'animazione'},
    'teso': {'thriller', 'horror', 'mystery', 'mistero', 'crime'},
    'emotivo': {'drama', 'dramma', 'romance', 'romantico'},
    'riflessivo': {'documentary', 'documentario', 'science fiction', 'fantascienza', 'drama', 'dramma'},
    'energico': {'action', 'azione', 'adventure', 'avventura'},
}


def hard_match(card: dict, intent: DiscoveryIntent, region: str, max_age_days: int, now=None) -> bool:
    now = now or datetime.now(timezone.utc)
    if card['content_type'] != intent.category or card.get('is_adult') is not False:
        return False
    released = card.get('release_date')
    if not released or date.fromisoformat(str(released)[:10]) > now.date():
        return False
    if str(card['id']) in {str(value) for value in [*intent.excluded_content_ids,*intent.rejected_proposal_ids]}:
        return False
    genres = set().union(*(genre_keys(g) for g in card.get('genres', []))) if card.get('genres') else set()
    desired=set().union(*(genre_keys(g) for g in intent.genres)) if intent.genres else set()
    excluded=set().union(*(genre_keys(g) for g in intent.exclude_genres)) if intent.exclude_genres else set()
    if desired and not genres.intersection(desired):
        return False
    if genres.intersection(excluded):
        return False
    duration = card.get('runtime_minutes') if intent.category == 'movie' else card.get('episode_runtime_minutes')
    if intent.max_minutes is not None and (duration is None or duration > intent.max_minutes or duration <= 0):
        return False
    year = card.get('release_year')
    if intent.min_year and (not year or year < intent.min_year): return False
    if intent.max_year and (not year or year > intent.max_year): return False
    if intent.min_public_rating is not None:
        rating=card.get('audience_rating')
        if rating is None or not 0<=rating<=10 or rating<intent.min_public_rating:return False
    if intent.languages and card.get('language') not in intent.languages: return False
    if intent.platform_required:
        wanted = {str(value) for value in intent.platform_ids}
        valid = False
        for offer in card.get('availability', []):
            checked = offer.get('checked_at')
            if isinstance(checked, str): checked = datetime.fromisoformat(checked.replace('Z', '+00:00'))
            if checked and checked.tzinfo is None: checked = checked.replace(tzinfo=timezone.utc)
            if (offer['region'] == region and str(offer['provider_id']) in wanted and offer['mode'] in intent.availability_modes
                and offer.get('source') == 'tmdb/justwatch' and checked and now - timedelta(days=max_age_days) <= checked <= now):
                valid = True; break
        if not valid: return False
    return True


def order_candidates(entries, intent, preference, seed, seen=(), learned=None):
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
    # Exploration priority depends only on the seed hash. Avoid recomputing
    # genre/franchise penalties over the entire remaining catalog every fifth pick.
    exploration_heap = [(entry[1], index, entry) for index, entry in enumerate(scored)]
    heapq.heapify(exploration_heap)
    remaining = {entry[2]['id'] for entry in scored}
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
        if exploration:
            while exploration_heap[0][2][2]['id'] not in remaining:
                heapq.heappop(exploration_heap)
            chosen = heapq.heappop(exploration_heap)[2]
        else:
            chosen = max(window, key=priority)
        scored.remove(chosen); remaining.remove(chosen[2]['id'])
        card = chosen[2]; result.append(str(card['id']))
        recent_genres.append((card.get('genres') or [''])[0]); recent_titles.append(card['title'].split(':')[0].casefold())
    return result
