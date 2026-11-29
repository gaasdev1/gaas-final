"""Bounded focus rules. Unsupported/negative/corrected requests use existing AI."""
import re
from fastapi import HTTPException
from app.discovery.contracts import ChatOperation,DiscoveryIntent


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
