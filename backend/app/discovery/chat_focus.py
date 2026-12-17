"""Bounded focus rules. Unsupported/negative/corrected requests use existing AI."""
import re
from fastapi import HTTPException
from app.discovery.contracts import ChatOperation,DiscoveryIntent
from app.discovery.genres import LOOKUP,genre_id,genre_label,matching_name

_REQUEST_PREFIX = (
    r"(?:(?:nuova ricerca|(?:vorrei )?cambiare direzione|cambio direzione|"
    r"(?:cambia|cambiamo|voglio cambiare) genere|anzi|oggi|stasera|adesso|ok)\s*[:,]?\s+)?"
    r"(?:(?:voglio|cerco|cerca|mostrami|vorrei|meglio|fammi vedere|passiamo a(?:l|lla|i|lle)?)"
    r"(?: vedere| guardare| provare)?\s+)?"
)
_GENRE_REQUEST = re.compile(
    _REQUEST_PREFIX+r"(?:solo\s+)?(?:(?:un|una|dei|delle|il|la)\s+)?"
    r"(?:(film|serie(?: tv)?)\s+(?:d['’]|di\s+)?(?:genere\s+)?)?"
    r"([a-zà-ÿ][a-zà-ÿ &-]*?)(?:\s*,?\s+per favore)?[.!?]?", re.I,
)
_AFFIRM_EXCEPTION = re.compile(
    r"(?:usa l['’]eccezione solo per questa ricerca|(?:s[iì]|confermo|va bene|ok)"
    r"(?:\s*,?\s+solo (?:per )?questa ricerca)?)[.!]?", re.I,
)
_DECLINE_EXCEPTION = re.compile(
    r"(?:mantieni l['’]esclusione|no(?:\s*,?\s+(?:grazie|lascia stare))?)[.!]?", re.I,
)


def explicit_duration_refinement(message,previous):
    """Only a complete, unambiguous duration answer; preserve every other field."""
    match=re.fullmatch(r"(?:(?:per questa ricerca\s+)?(?:ho\s+)?(?:al massimo|massimo|entro|sotto)\s+)?(\d+)\s*(?:minuti|min)[.!]?(?:\s+mantieni (?:gli )?altri criteri e non modificare i miei gusti permanenti[.!]?)?",message.strip(),re.I)
    if not match or not 5<=int(match[1])<=360:return None
    return DiscoveryIntent.model_validate(previous).model_copy(update={'max_minutes':int(match[1])})


def explicit_search(message,previous,vocab):
    match=re.fullmatch(r"(?:nuova ricerca\s*[:,]?\s*)?(?:(?:voglio|cerco|mostrami)\s+)?(?:solo\s+)?(?:(film|serie(?: tv)?)\s*(?:d['’]|di\s+)?)?([a-zà-ÿ -]+?)\s+(?:sotto|entro|meno di)\s+(\d+)\s*(?:minuti|min)[.!]?",message.strip(),re.I)
    if not match:return None
    category,term,minutes=match.groups();term=term.strip().casefold()
    from app.discovery.genres import matching_name
    term={'commedie':'commedia','thriller':'thriller'}.get(term,term)
    genre=matching_name(term,vocab['genres']);minutes=int(minutes)
    if not genre or not 5<=minutes<=360:return None
    return DiscoveryIntent(category='tv' if category and category.casefold().startswith('serie') else 'movie' if category else previous['category'],genres=[genre],max_minutes=minutes)


def explicit_genre_refinement(message, previous, vocab):
    """Replace the genre of the current search while keeping its other filters."""
    match=_GENRE_REQUEST.fullmatch(message.strip())
    if not match:
        return None
    category, term=match.groups()
    term={'documentari':'documentario','commedie':'commedia','drammi':'dramma'}.get(term.casefold(),term)
    genre=matching_name(term,vocab['genres'])
    if genre is None:
        return None
    current=DiscoveryIntent.model_validate(previous)
    return current.model_copy(update={
        'category': ('movie' if category.casefold()=='film' else 'tv') if category else current.category,
        'genres': [genre],
        'exclude_genres':[g for g in current.exclude_genres if genre_id(g)!=genre_id(genre)],
    })

def exception_reply(message, previous, prefs):
    """Resolve only the last question and exactly the stored request."""
    last=next((m for m in reversed(previous['conversation']) if m.get('role')=='assistant'),{})
    question=last.get('genre_exception')
    message=message.strip()
    affirmative=_AFFIRM_EXCEPTION.fullmatch(message)
    negative=_DECLINE_EXCEPTION.fullmatch(message)
    if not (affirmative or negative):
        return None,[]
    if not question and not last.get('constraint_conflict') and not message.casefold().startswith(('usa l','mantieni l')):
        return None,[]
    if not question or question['version']!=previous['version']:
        return ChatOperation(operation='clarify',assistant_message='Quella domanda appartiene a un’altra ricerca. Dimmi quale genere cerchi adesso.'),[]
    if negative:
        return ChatOperation(operation='inform',assistant_message='Tengo l’esclusione. Puoi scegliere un altro genere.'),[]
    intent=DiscoveryIntent.model_validate(question['intent'])
    granted=[b for b in prefs.blocked_genres if b in question['genres']]
    return ChatOperation(operation='update_intent',assistant_message='Applico l’eccezione a questa ricerca.',intent=intent),granted

def unsupported_genre_change(message, current, proposed, vocab, reference_genres=()):
    """A model suggestion may not silently replace genres without text support."""
    old={genre_id(g) for g in current.genres}
    new={genre_id(g) for g in proposed.genres}
    if old and not new and not re.search(
        r"\b(?:(?:qualsiasi|qualunque) genere|tutti i generi|nessun (?:filtro di )?genere|"
        r"(?:togli|rimuovi|azzera) (?:tutti i filtri|(?:il filtro (?:sul|di) )?genere))\b",message,re.I
    ):
        return True
    mentions={}
    known={genre_id(g) for g in vocab['genres']}
    for alias in LOOKUP:
        key=genre_id(alias)
        if key not in known:
            continue
        for match in re.finditer(r'(?<!\w)'+re.escape(alias)+r'(?!\w)',message,flags=re.I):
            before=message[:match.start()]
            denied=bool(re.search(r"\b(?:niente|senza|no|non(?: voglio| mi va| mi interessa)?)\s+(?:(?:un|una|il|la|dei|le|gli)\s+)?$",before,re.I))
            if key not in mentions or match.end()>mentions[key][0]:
                mentions[key]=(match.end(),denied)
    allowed={key for key,(_,denied) in mentions.items() if not denied}
    denied={key for key,(_,denied) in mentions.items() if denied}
    if reference_genres and not allowed and re.match(r'^\s*(?:come|simil[ei] a|qualcosa come)\b',message,re.I):
        return bool(new&denied or new-{genre_id(g) for g in reference_genres})
    if new&denied or new-old-allowed:
        return True
    requested=re.search(r"\b(?:cerco|cerca|voglio|vorrei|mostrami|genere|passiamo|cambio direzione)\b",message,re.I)
    return bool(requested and allowed and new!=allowed)

def applied_search_summary(intent):
    category='film' if intent.category=='movie' else 'serie TV'
    details=[category]
    if intent.genres:details.append(', '.join(genre_label(g) for g in intent.genres))
    if intent.min_year and intent.max_year:details.append(f'{intent.min_year}–{intent.max_year}')
    elif intent.min_year:details.append(f'dal {intent.min_year}')
    elif intent.max_year:details.append(f'fino al {intent.max_year}')
    if intent.max_minutes:details.append(f'massimo {intent.max_minutes} min'+(' per episodio' if intent.category=='tv' else ''))
    return 'Cerco '+ ' · '.join(details)+'.'


def plan(payload,previous,selected,vocab):
    pending=next((m.get('focus_question') for m in reversed(previous['conversation']) if m.get('role')=='assistant'),None)
    if payload.resolve_focus_request_id:
        if not pending or pending.get('request_id')!=str(payload.resolve_focus_request_id) or payload.focus not in ('title','independent'):
            raise HTTPException(409,detail={'code':'stale_focus_question'})
        if payload.focus=='title' and (not selected or str(payload.selected_content_id)!=pending['reference_id']):
            raise HTTPException(409,detail={'code':'stale_focus_question'})
        value=pending['related_intent'] if payload.focus=='title' else pending['independent_intent']
        if payload.focus=='title':value={**value,'genres':list(selected.get('genres',[]))[:12]}
        return ChatOperation(operation='update_intent',assistant_message='Cerco con questi criteri.',intent=DiscoveryIntent.model_validate(value)),None
    if selected and payload.focus in (None,'auto') and re.fullmatch(r'(?:qualcosa|un film|una serie)\s+(?:di\s+)?pi[uù]\s+legger[oa][.!]?',payload.message.strip(),re.I):
        independent=DiscoveryIntent(category=previous['intent']['category'],moods=['leggero'])
        related=independent.model_copy(update={'genres':list(selected.get('genres',[]))[:12]})
        question={'request_id':str(payload.request_id),'original_message':payload.message,'reference_id':selected['id'],'related_intent':related.model_dump(mode='json'),'independent_intent':independent.model_dump(mode='json')}
        return ChatOperation(operation='clarify',assistant_message='Vuoi qualcosa di simile a questo titolo oppure una nuova ricerca?'),question
    if selected and payload.focus=='title' and re.fullmatch(r'(?:film\s+)?(?:qualcosa\s+di\s+)?simil[ei]\s+a\s+questo[.!]?',payload.message.strip(),re.I):
        return ChatOperation(operation='update_intent',assistant_message='Cerco titoli con caratteristiche affini.',intent=DiscoveryIntent(category=previous['intent']['category'],genres=list(selected.get('genres',[]))[:12])),None
    return None,None
