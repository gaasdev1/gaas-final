"""Deterministic session evidence. Scores are contributions, never probabilities."""
import hashlib
from collections import Counter
from dataclasses import dataclass
from math import log1p
from app.discovery.genres import genre_keys

VERSION = 'adaptive-v1'

@dataclass(frozen=True)
class Policy:
    minimum_decisions: int = 8
    minimum_dimensions: int = 2
    stable_updates: int = 2
    coherence: float = .6
    minimum_interests: int = 2

def features(card):
    minutes=card.get('runtime_minutes') if card.get('content_type')=='movie' else card.get('episode_runtime_minutes')
    year=card.get('release_year')
    return {'genres':set().union(*(genre_keys(g) for g in card.get('genres',[]))) if card.get('genres') else set(),
      'keywords':{str(t).casefold() for t in card.get('tags',[])},
      'language':{card['language']} if card.get('language') else set(),
      'duration':{str(int(minutes)//30)} if minutes and minutes>0 else set(),
      'year':{str(int(year)//10)} if year else set()}

def evidence(decisions,by_id):
    positive=[];negative=[];distinct={}
    for d in decisions:distinct[str(d['content_id'])]=d
    for key,d in distinct.items():
        if key not in by_id:continue
        if d['decision_kind'] in ('interested','superlike'):positive.append(features(by_id[key]))
        elif d['decision_kind']=='not_now':negative.append(features(by_id[key]))
    return distinct,positive,negative

def rank(cards,prefs,learned,intent,decisions,seed):
    by_id={str(c['id']):c for c in cards};distinct,positive,negative=evidence(decisions,by_id)
    # Negative evidence is weak and never promotes an entire genre to a ban.
    pos={k:Counter(v for f in positive for v in f[k]) for k in features({})}
    neg={k:Counter(v for f in negative for v in f[k]) for k in features({})}
    liked=set().union(*(genre_keys(g) for g in prefs.favorite_genres)) if prefs.favorite_genres else set()
    avoided=set().union(*(genre_keys(g) for g in prefs.avoid_genres)) if prefs.avoid_genres else set()
    results=[]
    for card in cards:
        f=features(card);parts=[]
        def add(source,value,label):
            if value:parts.append({'source':source,'value':round(value,4),'reason':label})
        if intent.personalization!='explore':
            add('declared',4*len(f['genres']&liked)-5*len(f['genres']&avoided),'Generi dichiarati nel profilo')
            add('watched',sum(learned.get(g,0) for g in f['genres']),'Giudizi sui contenuti già visti')
        for dimension,weight in [('genres',4),('keywords',6),('duration',1.5),('language',1.5),('year',1)]:
            score=sum(pos[dimension][v]/max(1,len(positive))-.18*neg[dimension][v]/max(1,len(negative)) for v in f[dimension])*weight
            add('session_'+dimension,score,{'genres':'Generi degli interessi e scarti di questa ricerca','keywords':'Parole chiave degli interessi e scarti di questa ricerca','duration':'Durate dei titoli valutati in questa ricerca','language':'Lingue dei titoli valutati in questa ricerca','year':'Periodi dei titoli valutati in questa ricerca'}[dimension])
        d=distinct.get(str(card['id']))
        if d and d['decision_kind'] in ('interested','superlike'):add('direct_interest',1.5,'Hai espresso interesse per questo titolo')
        from app.discovery.ranking import MOOD_GENRES
        mood_keys=set().union(*(genre_keys(g) for mood in intent.moods for g in MOOD_GENRES[mood])) if intent.moods else set()
        add('intent_mood',2*len(f['genres']&mood_keys),'Generi associati al mood richiesto (regola euristica)')
        popular=min(1,log1p(max(0,float(card.get('popularity') or 0)))/10)
        add('catalog',popular*(-2 if intent.popularity=='less_known' else 3 if intent.popularity=='popular' else 1),'Popolarità disponibile nel catalogo' if intent.popularity!='less_known' else 'Richiesta di titoli meno conosciuti')
        reasons=[p['reason'] for p in sorted(parts,key=lambda p:-p['value']) if p['value']>0][:3]
        explicit=[]
        if intent.genres:explicit.append('Rispetta i generi richiesti')
        if intent.max_minutes:explicit.append('Entro la durata richiesta')
        if intent.languages:explicit.append('Nella lingua richiesta')
        if intent.min_year or intent.max_year:explicit.append('Nel periodo richiesto')
        if intent.platform_required:explicit.append('Offerta memorizzata conforme alla piattaforma richiesta')
        score=sum(p['value'] for p in parts)
        results.append({**card,'affinity':{'version':VERSION,'contributions':parts,'score':round(score,4),'reasons':list(dict.fromkeys(explicit+reasons)) or ['Proposta esplorativa conforme ai vincoli']}})
    return sorted(results,key=lambda c:(-c['affinity']['score'],hashlib.sha256(f'{seed}:{c["id"]}'.encode()).hexdigest()))

def readiness(decisions,all_cards,ranked,intent,previous=None,policy=Policy()):
    by_id={str(c['id']):c for c in all_cards};distinct,positive,negative=evidence(decisions,by_id)
    dimensions=set()
    for field in ['genres','max_minutes','languages','platform_required']:
        if getattr(intent,field):dimensions.add({'max_minutes':'duration','platform_required':'availability'}.get(field,field))
    if intent.min_year or intent.max_year:dimensions.add('year')
    if len(positive)>=3:
        for k in features({}):
            counts=Counter(v for f in positive for v in f[k])
            baseline=Counter(v for card in all_cards for v in features(card)[k])
            if any(n/len(positive)>=policy.coherence and n/len(positive)>=baseline[value]/max(1,len(all_cards))+.1 for value,n in counts.items()):dimensions.add(k)
    top=[str(c['id']) for c in ranked[:3]]
    signature=hashlib.sha256(str((VERSION,policy)).encode()).hexdigest()
    previous=previous if previous and previous.get('policy_signature')==signature else {}
    same=bool(top and previous.get('top_ids') and top[0]==previous['top_ids'][0] and len(set(top)&set(previous['top_ids']))>=min(2,len(top)))
    digest=hashlib.sha256(str(sorted((k,d['decision_kind']) for k,d in distinct.items())).encode()).hexdigest()
    changed=digest!=previous.get('evidence_digest')
    stable=(previous.get('stable_updates',0)+1 if same else 1) if changed else previous.get('stable_updates',0) if same else 1
    supported=bool(ranked and ranked[0]['affinity']['score']>0 and len(positive)>=policy.minimum_interests)
    enough=len(distinct)>=policy.minimum_decisions and len(dimensions)>=policy.minimum_dimensions and supported
    ready=bool(enough and stable>=policy.stable_updates)
    question=None
    if not ranked:
        question='Non restano candidati idonei. Vuoi ampliare durata, generi o piattaforme nella chat?'
    elif not ready and len(distinct)>=policy.minimum_decisions:
        if len(positive)<policy.minimum_interests:question=f'Quali {policy.minimum_interests} titoli si avvicinano a ciò che cerchi? Puoi anche cambiare direzione nella chat: gli scarti, da soli, non bastano.'
        elif len(dimensions)<policy.minimum_dimensions:question='Preferisci un titolo breve o una storia più lunga? Dimmi anche un genere o una lingua per questa ricerca.'
    return {'policy_version':VERSION,'policy_signature':signature,'minimum_decisions':policy.minimum_decisions,'minimum_interests':policy.minimum_interests,'informative_decisions':len(distinct),'dimensions':sorted(dimensions),'stable_updates':stable,'required_stable_updates':policy.stable_updates,'top_ids':top,'evidence_digest':digest,'ready':ready,'label':'Proposte pronte' if ready else 'Stiamo affinando' if len(distinct)>=3 else 'Esplora','question':question}

def diverse_final(ranked):
    """Small diversity penalty within the best 30; keep exact score provenance."""
    from copy import deepcopy
    remaining=list(ranked);chosen=[];genres=Counter();franchises=Counter()
    def penalty(card):
        lead=(card.get('genres') or [''])[0]
        franchise=card['title'].split(':')[0].casefold()
        return .8*genres[lead]+1.2*franchises[franchise]
    while remaining and len(chosen)<3:
        selected=max(remaining[:30],key=lambda c:c['affinity']['score']-penalty(c))
        remaining.remove(selected);card=deepcopy(selected);cost=penalty(card)
        if cost:
            card['affinity']['contributions'].append({'source':'diversity','value':-cost,'reason':'Diversità rispetto alle proposte precedenti'})
            card['affinity']['score']=round(card['affinity']['score']-cost,4)
            card['affinity']['reasons'].append('Ordine bilanciato con la diversità delle alternative')
        chosen.append(card);genres[(card.get('genres') or [''])[0]]+=1;franchises[card['title'].split(':')[0].casefold()]+=1
    return chosen+remaining
