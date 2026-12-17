"""Bounded explicit year/audience requests; no model call or implicit persistence."""
import re
from fastapi import HTTPException
from app.discovery.contracts import DiscoveryIntent,DurablePreferences,ChatOperation
from app.discovery.genres import genre_id, genre_label, matching_name

_PERIOD_SUBJECT = re.compile(
    r"(?:(?:s[iì]|ok|confermo|nuova ricerca|(?:anzi\s+)?ho cambiato idea|cambia genere)\s*[:,]?\s+)?"
    r"(?:(?:cerca|mostrami|fammi vedere|(?:voglio|vorrei)(?: vedere| guardare)?|cerco|mi consigli|mi proponi)\s+)?"
    r"(?:solo\s+)?(?:(?:un po['’]?|una selezione|card|titoli|proposte)\s+di\s+|(?:un|una|dei|delle)\s+)?"
    r"(?P<category>film|serie(?: tv)?)"
    r"(?:\s+(?:(?:d['’]|di\s+)(?:genere\s+)?)?(?P<genre>[a-zà-ÿ][a-zà-ÿ &-]*))?"
)


def _period_subject(prefix, genres):
    prefix = re.sub(r"\s+uscit[oaie]$", "", prefix.strip(" ,"))
    if prefix in ("", "solo", "restringi agli anni", "restringi", "anni"):
        return {}
    match = _PERIOD_SUBJECT.fullmatch(prefix)
    if not match:
        return None
    category, term = match.group("category", "genre")
    subject = {'category': 'movie' if category == 'film' else 'tv'}
    if term:
        genre = matching_name(term, genres)
        if not genre:
            return None
        subject['genres'] = [genre]
    return subject


def chat_filter_operation(message,previous,prefs,*,genres=()):
    text=message.strip().casefold();updates={}
    years=re.search(r'\b(?:dal|da|tra|fra)\s+(?:il\s+)?(\d{4})\s+(?:al|a|e)\s+(?:il\s+)?(\d{4})\b',text)
    open_years=re.search(r'\b(?:dal|da)\s+(?:il\s+)?(\d{4})\s+in poi\b',text) if not years else None
    if years:updates.update(min_year=int(years[1]),max_year=int(years[2]))
    elif open_years:updates.update(min_year=int(open_years[1]),max_year=None)
    else:
        minimum=re.search(r'\b(?:dal|da|anno minimo)\s+(?:il\s+)?(\d{4})\b',text)
        maximum=re.search(r'\b(?:fino al|entro il|anno massimo)\s+(\d{4})\b',text)
        if minimum:updates['min_year']=int(minimum[1])
        if maximum:updates['max_year']=int(maximum[1])
    vote=re.search(r'\b(?:voto|valutazione)(?:\s+(?:del pubblico|pubblico))?\s*(?:minimo|minima|almeno|da|>=)\s*([+-]?\d+(?:[.,]\d+)?)',text)
    if vote:updates['min_public_rating']=float(vote[1].replace(',','.'))
    if re.search(r'qualsiasi anno|nessun limite (?:di |sugli )?ann|rimuovi (?:il filtro|i limiti) (?:di |sugli )?ann',text):updates.update(min_year=None,max_year=None)
    if re.search(r'nessun voto minimo|nessuna soglia|rimuovi (?:il )?(?:filtro|limite|vincolo)(?: sul| di)? voto',text):updates['min_public_rating']=None
    if not updates:return None
    permanent=bool(re.search(r'salva\b.*(?:profilo|preferenze)|(?:nelle|come) preferenze permanenti|d.ora in poi|sempre',text)) and not re.search(r'non\b.*(?:salva|permanent)',text)
    subject = {}
    period=years or open_years
    if period and not permanent:
        prefix=text[:period.start()]
        subject = _period_subject(prefix, genres)
        if subject is None and open_years and prefix.strip(" ,") in ("sì", "si", "ok", "confermo"):
            subject = {}
        if subject is None:
            return None
        suffix = text[period.end():]
        if vote and vote.start() >= period.end():
            start, end = vote.span()
            if text[period.end():start].strip(" ,.") in ("", "e", "con", "e con"):
                suffix = text[end:]
        # A repeated genre adds no constraint. Anything else needs interpretation.
        repeat = re.fullmatch(r"(?:stasera\s+)?(?:voglio|vorrei)\s+(.+)", suffix.strip(" ,.;!?"))
        if repeat and matching_name(repeat[1], genres) in subject.get('genres', []):
            suffix = ""
        # Decline the shortcut when other words could carry a condition.
        if suffix.strip(" ,.;!?"):
            return None
    if not permanent and set(updates)=={'min_year'} and 1900<=updates['min_year']<=2100:
        upper=previous.get('max_year')
        minimum=updates['min_year']
        if upper is not None and minimum>upper:
            return ChatOperation(operation='clarify',assistant_message=f"Hai ancora il limite del {upper}. Vuoi cercare dal {minimum} in poi? Scrivi «dal {minimum} in poi» o indica un nuovo intervallo.")
    if not permanent and set(updates)=={'max_year'} and 1900<=updates['max_year']<=2100:
        lower=previous.get('min_year')
        maximum=updates['max_year']
        if lower is not None and maximum<lower:
            return ChatOperation(operation='clarify',assistant_message=f"La ricerca parte dal {lower}. Quale nuovo intervallo vuoi usare fino al {maximum}?")
    try:
        if permanent:
            proposal=DurablePreferences.model_validate({**prefs.model_dump(mode='json'),**updates})
            return ChatOperation(operation='propose_preference',assistant_message='Vuoi salvare questi filtri nelle tue preferenze?',preference_proposal=proposal)
        if subject.get('genres'):
            genre=genre_id(subject['genres'][0])
            subject['exclude_genres']=[g for g in previous.get('exclude_genres',[]) if genre_id(g)!=genre]
        intent=DiscoveryIntent.model_validate({**previous,**subject,**updates,'catalog_filter_overrides':list(dict.fromkeys([*previous.get('catalog_filter_overrides',[]),*updates]))})
    except ValueError:raise HTTPException(422,detail={'code':'invalid_catalog_filters','message':'Anni tra 1900 e 2100; voto tra 0 e 10, a passi di 0,5.'}) from None
    if subject.get('genres'):
        kind = 'film' if intent.category == 'movie' else 'serie TV'
        genre = genre_label(intent.genres[0]).lower()
        period_label=f"dal {intent.min_year} in poi" if intent.max_year is None else f"dal {intent.min_year} al {intent.max_year}"
        return ChatOperation(operation='update_intent',assistant_message=f"Cerco {kind} di genere {genre} {period_label}.",intent=intent)
    return ChatOperation(operation='update_intent',assistant_message='Aggiorno anno e voto per questa ricerca, conservando gli altri criteri.',intent=intent)
