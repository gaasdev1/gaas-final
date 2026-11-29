"""Bounded explicit year/audience requests; no model call or implicit persistence."""
import re
from fastapi import HTTPException
from app.discovery.contracts import DiscoveryIntent,DurablePreferences,ChatOperation

def chat_filter_operation(message,previous,prefs):
    text=message.casefold();updates={}
    years=re.search(r'\b(?:dal|da|tra|fra)\s+(\d{4})\s+(?:al|a|e)\s+(\d{4})\b',text)
    if years:updates.update(min_year=int(years[1]),max_year=int(years[2]))
    else:
        minimum=re.search(r'\b(?:dal|da|anno minimo)\s+(\d{4})\b',text)
        maximum=re.search(r'\b(?:fino al|entro il|anno massimo)\s+(\d{4})\b',text)
        if minimum:updates['min_year']=int(minimum[1])
        if maximum:updates['max_year']=int(maximum[1])
    vote=re.search(r'\b(?:voto|valutazione)(?:\s+(?:del pubblico|pubblico))?\s*(?:minimo|minima|almeno|da|>=)\s*([+-]?\d+(?:[.,]\d+)?)',text)
    if vote:updates['min_public_rating']=float(vote[1].replace(',','.'))
    if re.search(r'qualsiasi anno|nessun limite (?:di |sugli )?ann|rimuovi (?:il filtro|i limiti) (?:di |sugli )?ann',text):updates.update(min_year=None,max_year=None)
    if re.search(r'nessun voto minimo|nessuna soglia|rimuovi (?:il )?(?:filtro|limite|vincolo)(?: sul| di)? voto',text):updates['min_public_rating']=None
    if not updates:return None
    permanent=bool(re.search(r'salva\b.*(?:profilo|preferenze)|(?:nelle|come) preferenze permanenti|d.ora in poi|sempre',text)) and not re.search(r'non\b.*(?:salva|permanent)',text)
    try:
        if permanent:
            proposal=DurablePreferences.model_validate({**prefs.model_dump(mode='json'),**updates})
            return ChatOperation(operation='propose_preference',assistant_message='Vuoi salvare questi filtri nelle tue preferenze?',preference_proposal=proposal)
        intent=DiscoveryIntent.model_validate({**previous,**updates,'catalog_filter_overrides':list(dict.fromkeys([*previous.get('catalog_filter_overrides',[]),*updates]))})
    except ValueError:raise HTTPException(422,detail={'code':'invalid_catalog_filters','message':'Anni tra 1900 e 2100; voto tra 0 e 10, a passi di 0,5.'}) from None
    return ChatOperation(operation='update_intent',assistant_message='Aggiorno anno e voto per questa ricerca, conservando gli altri criteri.',intent=intent)
