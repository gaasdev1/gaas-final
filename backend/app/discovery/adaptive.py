"""Deterministic session evidence. Scores are contributions, never probabilities."""
import hashlib
from collections import Counter
from dataclasses import dataclass
from math import log1p
from app.discovery.genres import genre_keys

VERSION = 'adaptive-v1'
READINESS_VERSION = 'adaptive-v2-unique-dimensions'
DIMENSION_KEYS={'genres':'genres','max_minutes':'duration','languages':'language',
  'platform_required':'availability','min_year':'year','max_year':'year',
  'duration':'duration','language':'language','availability':'availability','year':'year','keywords':'keywords'}

def canonical_dimensions(values):
    return {DIMENSION_KEYS[value] for value in values if value in DIMENSION_KEYS}

def policy_signature(policy,legacy=False):
    if policy.mode=='dimensions-v2':
        # Keep the exact historic dataclass representation/signature for rollback.
        fields=('minimum_decisions','minimum_dimensions','stable_updates','coherence','minimum_interests')
        representation='Policy('+', '.join(f'{k}={getattr(policy,k)!r}' for k in fields)+')'
        value=f'({(VERSION if legacy else READINESS_VERSION)!r}, {representation})'
    else:
        import json
        from app.discovery.candidate_support import VERSION as support_version,PARAMETERS,GENERIC_KEYWORDS
        value=json.dumps({'version':support_version,'decisions':policy.minimum_decisions,'interests':policy.minimum_interests,
          'stability':policy.stable_updates,'rules':PARAMETERS,'generic':sorted(GENERIC_KEYWORDS)},sort_keys=True)
        if policy.mode=='candidate-support-v2':value+='|candidate-support-v2:original-leader-and-supported-alternatives'
    if policy.compatibility_version != 'legacy':
        import json
        from app.discovery.compatibility import WEIGHTS,SUPPORT_RULES
        value += '|'+policy.compatibility_version+'|'+json.dumps({'weights':WEIGHTS,'rules':SUPPORT_RULES},sort_keys=True)
    return hashlib.sha256(value.encode()).hexdigest()

def readiness_version(policy):
    if policy.compatibility_version=='compatibility-v2':return 'compatibility-v2-support'
    if policy.mode=='dimensions-v2':return READINESS_VERSION
    if policy.mode=='candidate-support-v2':return policy.mode
    from app.discovery.candidate_support import VERSION as support_version
    return support_version

@dataclass(frozen=True)
class Policy:
    minimum_decisions: int = 8
    minimum_dimensions: int = 2
    stable_updates: int = 2
    coherence: float = .6
    minimum_interests: int = 2
    mode: str = 'dimensions-v2'
    compatibility_version: str = 'legacy'

def features(card):
    minutes=card.get('runtime_minutes') if card.get('content_type')=='movie' else card.get('episode_runtime_minutes')
    year=card.get('release_year')
    return {'genres':set().union(*(genre_keys(g) for g in card.get('genres',[]))) if card.get('genres') else set(),
      'keywords':{str(t).casefold() for t in card.get('tags',[])},
      'language':{card['language']} if card.get('language') else set(),
      'duration':{str(int(minutes)//30)} if minutes and minutes>0 else set(),
      'year':{str(int(year)//10)} if year else set()}

def evidence(decisions,by_id,feature_by_id=None):
    positive=[];negative=[];distinct={}
    for d in decisions:distinct[str(d['content_id'])]=d
    for key,d in distinct.items():
        if key not in by_id:continue
        if d['decision_kind'] in ('interested','superlike'):positive.append(feature_by_id[key] if feature_by_id is not None else features(by_id[key]))
        elif d['decision_kind']=='not_now':negative.append(feature_by_id[key] if feature_by_id is not None else features(by_id[key]))
    return distinct,positive,negative

def rank(cards,prefs,learned,intent,decisions,seed,feature_by_id=None):
    by_id={str(c['id']):c for c in cards};distinct,positive,negative=evidence(decisions,by_id,feature_by_id)
    # Negative evidence is weak and never promotes an entire genre to a ban.
    pos={k:Counter(v for f in positive for v in f[k]) for k in features({})}
    neg={k:Counter(v for f in negative for v in f[k]) for k in features({})}
    liked=set().union(*(genre_keys(g) for g in prefs.favorite_genres)) if prefs.favorite_genres else set()
    avoided=set().union(*(genre_keys(g) for g in prefs.avoid_genres)) if prefs.avoid_genres else set()
    requested=set().union(*(genre_keys(g) for g in intent.genres)) if intent.genres else set()
    from app.discovery.ranking import MOOD_GENRES
    mood_keys=set().union(*(genre_keys(g) for mood in intent.moods for g in MOOD_GENRES[mood])) if intent.moods else set()
    results=[]
    for card in cards:
        f=feature_by_id[str(card['id'])] if feature_by_id is not None else features(card);parts=[]
        def add(source,value,label):
            if value:parts.append({'source':source,'value':round(value,4),'reason':label})
        # An explicit genre search must not reward unrelated genres merely
        # because a broad, multi-genre title also happens to pass its hard filter.
        focused_genres=f['genres']&requested if requested else f['genres']
        if requested:
            add('intent_genres',4*len(focused_genres)/max(1,len(f['genres'])),'Coerenza con i generi richiesti')
        if intent.personalization=='usual':
            add('declared',4*len(focused_genres&liked)-5*len(f['genres']&avoided),'Generi dichiarati nel profilo')
            add('watched',sum(learned.get(g,0) for g in f['genres'] if g in focused_genres or learned.get(g,0)<0),'Giudizi sui contenuti già visti')
        for dimension,weight in [('genres',4),('keywords',6),('duration',1.5),('language',1.5),('year',1)]:
            # Keep negative evidence on every genre, including genres outside
            # the request. Only positive support is scoped to explicit genres.
            score=sum((pos[dimension][v]/max(1,len(positive)) if dimension!='genres' or v in focused_genres else 0)-.18*neg[dimension][v]/max(1,len(negative)) for v in f[dimension])*weight
            add('session_'+dimension,score,{'genres':'Generi degli interessi e scarti di questa ricerca','keywords':'Parole chiave degli interessi e scarti di questa ricerca','duration':'Durate dei titoli valutati in questa ricerca','language':'Lingue dei titoli valutati in questa ricerca','year':'Periodi dei titoli valutati in questa ricerca'}[dimension])
        d=distinct.get(str(card['id']))
        if d and d['decision_kind'] in ('interested','superlike'):add('direct_interest',1.5,'Hai espresso interesse per questo titolo')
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
        results.append({**card,'affinity':{'version':'adaptive-v2-explicit-genres' if requested else VERSION,'contributions':parts,'score':round(score,4),'reasons':list(dict.fromkeys(explicit+reasons)) or ['Proposta esplorativa conforme ai vincoli']}})
    return sorted(results,key=lambda c:(-c['affinity']['score'],hashlib.sha256(f'{seed}:{c["id"]}'.encode()).hexdigest()))

def _dimensions_readiness(decisions,all_cards,ranked,intent,previous=None,policy=Policy(),feature_by_id=None,*,advance_stability=True):
    by_id={str(c['id']):c for c in all_cards};distinct,positive,negative=evidence(decisions,by_id,feature_by_id)
    dimensions=set()
    for field in ['genres','max_minutes','languages','platform_required']:
        if getattr(intent,field):dimensions.add(DIMENSION_KEYS[field])
    if intent.min_year or intent.max_year:dimensions.add('year')
    if len(positive)>=3:
        # Extract catalog features once, rather than once for every dimension.
        catalog_features=[feature_by_id[str(card['id'])] if feature_by_id is not None else features(card) for card in all_cards]
        for k in features({}):
            counts=Counter(v for f in positive for v in f[k])
            baseline=Counter(v for f in catalog_features for v in f[k])
            if any(n/len(positive)>=policy.coherence and n/len(positive)>=baseline[value]/max(1,len(all_cards))+.1 for value,n in counts.items()):dimensions.add(k)
    top=[str(c['id']) for c in ranked[:3]]
    signature=policy_signature(policy)
    # Ranking/stability rules did not change. A known old signature may supply
    # evidence history, but every gate/dimension is recomputed under this policy.
    previous=previous if previous and previous.get('policy_signature') in (signature,policy_signature(policy,legacy=True)) else {}
    same=bool(top and previous.get('top_ids') and top[0]==previous['top_ids'][0] and len(set(top)&set(previous['top_ids']))>=min(2,len(top)))
    digest=hashlib.sha256(str(sorted((k,d['decision_kind']) for k,d in distinct.items())).encode()).hexdigest()
    changed=digest!=previous.get('evidence_digest')
    stable=(previous.get('stable_updates',0)+1 if same else 1) if changed else previous.get('stable_updates',0) if same else 1
    if not advance_stability:stable=previous.get('stable_updates',0) if same and not changed else 0
    supported=bool(ranked and ranked[0]['affinity']['score']>0 and len(positive)>=policy.minimum_interests)
    enough=len(distinct)>=policy.minimum_decisions and len(dimensions)>=policy.minimum_dimensions and supported
    ready=bool(enough and stable>=policy.stable_updates)
    question=None
    if not ranked:
        question='Non restano candidati idonei. Vuoi ampliare durata, generi o piattaforme nella chat?'
    elif not ready and len(distinct)>=policy.minimum_decisions:
        if len(positive)<policy.minimum_interests:question=f'Quali {policy.minimum_interests} titoli si avvicinano a ciò che cerchi? Puoi anche cambiare direzione nella chat: gli scarti, da soli, non bastano.'
        elif len(dimensions)<policy.minimum_dimensions:
            # Ask only for missing evidence; merely displaying a question adds none.
            question=next((q for dimension,q in [
              ('duration','Quanto tempo hai per questo titolo?'),
              ('genres','Che genere ti va per questa ricerca?'),
              ('language','In quale lingua vorresti guardarlo?'),
              ('year','Preferisci un titolo recente o di un altro periodo?'),
              ('availability','Su quale piattaforma vuoi guardarlo?')]
              if dimension not in dimensions),'Quale caratteristica conta di più per questa ricerca?')
    return {'policy_version':READINESS_VERSION,'policy_signature':signature,'minimum_decisions':policy.minimum_decisions,'minimum_interests':policy.minimum_interests,'informative_decisions':len(distinct),'dimensions':sorted(dimensions),'stable_updates':stable,'required_stable_updates':policy.stable_updates,'top_ids':top,'evidence_digest':digest,'ready':ready,'label':'Proposte pronte' if ready else 'Stiamo affinando' if len(distinct)>=3 else 'Esplora','question':question}


def readiness(decisions,all_cards,ranked,intent,previous=None,policy=Policy(),feature_by_id=None,*,advance_stability=True,history_bootstrap=False):
    if policy.compatibility_version=='compatibility-v2':
        return compatibility_readiness(decisions,ranked,intent,previous,policy,advance_stability=advance_stability,history_bootstrap=history_bootstrap)
    if policy.mode=='dimensions-v2':
        return _dimensions_readiness(decisions,all_cards,ranked,intent,previous,policy,feature_by_id,advance_stability=advance_stability)
    if policy.mode not in ('candidate-support-v1','candidate-support-v2'):raise ValueError('Unsupported readiness policy')
    from app.discovery.candidate_support import identity,support_for_candidates,discriminating_question
    by_id={str(card['id']):card for card in all_cards}
    cache=feature_by_id if feature_by_id is not None else {key:features(card) for key,card in by_id.items()}
    distinct={str(d['content_id']):d for d in decisions}
    eligible={identity(by_id[key]) for key,d in distinct.items() if key in by_id and d['decision_kind'] in ('interested','superlike','not_now')}
    positive={identity(by_id[key]) for key,d in distinct.items() if key in by_id and d['decision_kind'] in ('interested','superlike')}
    support=support_for_candidates(decisions,all_cards,ranked,cache)
    top=[str(card['id']) for card in ranked[:3]];signature=policy_signature(policy)
    previous=previous if previous and previous.get('policy_signature')==signature else {}
    same=bool(top and previous.get('top_ids') and top[0]==previous['top_ids'][0] and len(set(top)&set(previous['top_ids']))>=min(2,len(top)))
    digest=hashlib.sha256(str(sorted((k,d['decision_kind']) for k,d in distinct.items())).encode()).hexdigest()
    changed=digest!=previous.get('evidence_digest')
    stable=(previous.get('stable_updates',0)+1 if same else 1) if changed else previous.get('stable_updates',0) if same else 1
    if not advance_stability:stable=previous.get('stable_updates',0) if same and not changed else 0
    missing=[]
    if not ranked:missing.append('no_candidates')
    if len(eligible)<policy.minimum_decisions:missing.append('insufficient_decisions')
    if len(positive)<policy.minimum_interests:missing.append('insufficient_interests')
    supported=bool(support and (support[0]['supported'] if policy.mode=='candidate-support-v2' else all(candidate['supported'] for candidate in support)))
    if not supported:missing.append('insufficient_candidate_support')
    leader=ranked[0]['affinity'] if ranked else {}
    neutral=50 if leader.get('compatibility') else 0
    if not ranked or leader['score']<=neutral:missing.append('unsupported_leader')
    if stable<policy.stable_updates:missing.append('unstable_result')
    ready=not missing;question=None;axis=None;message=None
    if not ranked:message='Nessun titolo rispetta tutti i criteri. Puoi rivederli nella Chat.'
    elif len(eligible)>=policy.minimum_decisions and not ready:
        if len(positive)<policy.minimum_interests:
            question=f'Quali {policy.minimum_interests} titoli si avvicinano a ciò che cerchi? Gli scarti, da soli, non bastano.';axis='interests'
        elif 'insufficient_candidate_support' in missing:
            axis,question=discriminating_question(ranked,cache,intent)
            if not question:message='Non ho ancora proposte sostenute abbastanza chiaramente dai dati disponibili. Puoi cambiare i criteri nella Chat.'
    return {'policy_version':readiness_version(policy),'policy_signature':signature,'minimum_decisions':policy.minimum_decisions,
      'minimum_interests':policy.minimum_interests,'informative_decisions':len(eligible),'recorded_decisions':len(distinct),
      'eligible_interests':len(positive),'dimensions':[],'support':support,'missing_reasons':missing,'question_axis':axis,
      **({'supported_proposal_ids':[c['content_id'] for c in support if c['supported']]} if policy.mode=='candidate-support-v2' else {}),
      'blocker_message':message,'stable_updates':stable,'required_stable_updates':policy.stable_updates,'top_ids':top,
      'evidence_digest':digest,'ready':ready,'label':'Proposte pronte' if ready else 'Stiamo affinando' if len(eligible)>=3 else 'Esplora','question':question}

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
            if card['affinity'].get('compatibility'):
                card['affinity']['selection_score']=round(card['affinity']['score']-cost,4)
            else:
                card['affinity']['score']=round(card['affinity']['score']-cost,4)
                card['affinity']['reasons'].append('Ordine bilanciato con la diversità delle alternative')
        chosen.append(card);genres[(card.get('genres') or [''])[0]]+=1;franchises[card['title'].split(':')[0].casefold()]+=1
    return chosen+remaining


def compatibility_readiness(decisions,ranked,intent,previous,policy,*,advance_stability,history_bootstrap=False):
    valid=[c for c in ranked if c.get('affinity',{}).get('support',{}).get('supported') and c['affinity']['score']>50]
    selected=valid[:3];leader=selected[0] if selected else None
    signature=policy_signature(policy);prior=previous if previous and previous.get('policy_signature')==signature else {}
    digest=(ranked[0]['affinity']['compatibility']['evidence_revision'] if ranked else hashlib.sha256(str(sorted((str(d['content_id']),d['decision_kind']) for d in decisions)).encode()).hexdigest())
    top=[str(c['id']) for c in selected];same=bool(top and prior.get('top_ids') and top[0]==prior['top_ids'][0]);changed=digest!=prior.get('evidence_digest')
    stable=(prior.get('stable_updates',0)+1 if same else 1) if advance_stability and changed else prior.get('stable_updates',0) if same and not changed else 0
    historical=bool(intent.personalization!='current_search' and leader and (history_bootstrap and leader['affinity']['support']['historical_positive_titles']>=2 or prior.get('historical_bootstrap') and same and not changed))
    missing=[]
    if not ranked:missing.append('no_candidates')
    elif not selected:missing.append('insufficient_candidate_support')
    if selected and stable<policy.stable_updates and not historical:missing.append('unstable_result')
    question=axis=None;message=None
    if not ranked:message=('Non ci sono altre proposte valide con questi criteri. Cambia un criterio nella Chat o avvia una nuova ricerca.' if intent.rejected_proposal_ids else 'Nessun titolo rispetta tutti i criteri. Rivedi un vincolo nella Chat.')
    elif not selected:
        from app.discovery.candidate_support import discriminating_question
        cache={str(c['id']):features(c) for c in ranked}
        axis,question=discriminating_question(ranked,cache,intent)
        if not question:message='Mancano interessi o giudizi pertinenti per una proposta sostenuta. Puoi indicarli nella Chat o rivedere i criteri.'
    return {'policy_version':'compatibility-v2-support','policy_signature':signature,'ready':not missing,'label':'Proposte pronte' if not missing else 'Stiamo affinando',
      'minimum_decisions':2,'minimum_interests':2,'recorded_decisions':len(decisions),'informative_decisions':max([c['affinity']['support']['external_positive_titles']+c['affinity']['support']['contrary_titles'] for c in ranked] or [0]),
      'eligible_interests':max([c['affinity']['support']['external_positive_titles'] for c in ranked] or [0]),'dimensions':[],
      'support':[c['affinity']['support'] for c in selected] or [c['affinity']['support'] for c in ranked[:3]],'supported_proposal_ids':top,'top_ids':top,
      'stable_updates':stable,'required_stable_updates':policy.stable_updates,'historical_bootstrap':historical,'evidence_digest':digest,
      'missing_reasons':missing,'question_axis':axis,'question':question,'blocker_message':message}
