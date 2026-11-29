"""Bounded metadata support from distinct external titles, never confidence.

No persistent cache, fitted model, score/ranking mutation or cross-user state.
The catalog index and evidence collapse live only for the current computation.
"""
from collections import Counter
from math import sqrt
import re
import unicodedata

VERSION='candidate-support-v1'
PARAMETERS={'minimum_anchors':2,'minimum_margin':2,'positive_share':.75,
            'maximum_genre_prevalence':.8,'maximum_keyword_prevalence':.2,
            'genre_cosine':.5,'keyword_cosine':.25,'minimum_shared_keywords':2,
            'minimum_metadata_axes':3,'minimum_context_axes':2,'context_agreement':.5}
# Fixed generic terms; aliases of catalog genres and known moods are also excluded.
GENERIC_KEYWORDS=frozenset({'film','movie','cinema','story','journey','friendship','love',
                           'character','life','drama','comedy','adventure','dark','light'})

def identity(card):
    title=re.sub(r'\W+',' ',unicodedata.normalize('NFKC',str(card.get('title') or '')).casefold()).strip()
    return (title or str(card['id']),card.get('release_year'),card.get('content_type'))

def support_for_candidates(decisions,cards,ranked,feature_by_id):
    by_id={str(card['id']):card for card in cards};n=max(1,len(cards))
    genre_df=Counter(v for f in feature_by_id.values() for v in f['genres'])
    keyword_df=Counter(v for f in feature_by_id.values() for v in f['keywords'])
    from app.discovery.genres import genre_keys
    from app.discovery.ranking import MOOD_GENRES
    generic=set(GENERIC_KEYWORDS)|set(MOOD_GENRES)|set(genre_df)
    informative_genres={v for v,count in genre_df.items() if count/n<=PARAMETERS['maximum_genre_prevalence']}
    specific_words={v for v,count in keyword_df.items() if count/n<=PARAMETERS['maximum_keyword_prevalence'] and not (genre_keys(v)&generic) and v not in generic}
    # One entry per current ID, then one title identity; cross-provider duplicates
    # never become independent anchors. Conflicting duplicate identities are adverse.
    distinct={str(d['content_id']):d for d in decisions}
    collapsed={}
    for key,d in distinct.items():
        if key not in by_id or d['decision_kind'] not in ('interested','superlike','not_now'):continue
        canonical=identity(by_id[key]);kind='negative' if d['decision_kind']=='not_now' else 'positive'
        if canonical not in collapsed:collapsed[canonical]={'id':key,'kind':kind}
        elif collapsed[canonical]['kind']!=kind:collapsed[canonical]['kind']='negative'
    needed={str(card['id']) for card in ranked[:3]}|{entry['id'] for entry in collapsed.values()}
    prepared={key:{'genres':f['genres']&informative_genres,'keywords':f['keywords']&specific_words,
                   'metadata_axes':sum(bool(values) for values in f.values()),'raw':f}
              for key,f in feature_by_id.items() if key in needed}
    def edge(left,right):
        if min(left['metadata_axes'],right['metadata_axes'])<PARAMETERS['minimum_metadata_axes']:return None
        shared_genres=left['genres']&right['genres'];shared_words=left['keywords']&right['keywords']
        cosine=lambda a,b:len(a&b)/sqrt(len(a)*len(b)) if a and b else 0
        thematic=(cosine(left['genres'],right['genres'])>=PARAMETERS['genre_cosine'] or
                  len(shared_words)>=PARAMETERS['minimum_shared_keywords'] and cosine(left['keywords'],right['keywords'])>=PARAMETERS['keyword_cosine'])
        if not thematic:return None
        axes=[k for k in ('language','duration','year') if left['raw'][k] and right['raw'][k]]
        matches=[k for k in axes if left['raw'][k]&right['raw'][k]]
        if len(axes)<PARAMETERS['minimum_context_axes'] or len(matches)/len(axes)<PARAMETERS['context_agreement']:return None
        return {'genres':sorted(shared_genres)[:6],'keywords':sorted(shared_words)[:6],'context':matches}
    result=[]
    for candidate in ranked[:3]:
        key=str(candidate['id']);positive=[];negative=[];own=identity(candidate)
        for canonical,anchor in collapsed.items():
            if canonical==own:continue
            shared=edge(prepared[key],prepared[anchor['id']])
            if shared is not None:(positive if anchor['kind']=='positive' else negative).append({'content_id':anchor['id'],'shared':shared})
        p=len(positive);q=len(negative)
        supported=(p>=PARAMETERS['minimum_anchors'] and p-q>=PARAMETERS['minimum_margin'] and p/max(1,p+q)>=PARAMETERS['positive_share'])
        parts=candidate.get('affinity',{}).get('contributions',[])
        result.append({'content_id':key,'supported':supported,'external_positive_titles':p,'contrary_titles':q,
          'positive_anchors':positive[:8],'contrary_anchors':negative[:8],'metadata_axes':prepared[key]['metadata_axes'],
          'contributions':{'positive':round(sum(x['value'] for x in parts if x['value']>0),4),
                           'negative':round(sum(x['value'] for x in parts if x['value']<0),4),
                           'popularity':round(sum(x['value'] for x in parts if x['source']=='catalog'),4),
                           'direct_interest':round(sum(x['value'] for x in parts if x['source']=='direct_interest'),4)}})
    return result


def discriminating_question(ranked,features,intent):
    """Finite top-30 split, no assumed answer or unobservable provider offers."""
    top=ranked[:30]
    if len(top)<2:return None,None
    options=[]
    fields=[('duration',bool(intent.max_minutes),'Quanto può durare un episodio?' if intent.category=='tv' else 'Quanto tempo hai per guardare qualcosa?'),
            ('genres',bool(intent.genres),'Quale genere ti va per questa ricerca?'),
            ('language',bool(intent.languages),'Preferisci una lingua in particolare?'),
            ('year',bool(intent.min_year or intent.max_year),'Preferisci un titolo recente o di un altro periodo?')]
    for order,(axis,resolved,question) in enumerate(fields):
        if resolved:continue
        values=[features[str(card['id'])][axis] for card in top]
        if sum(bool(v) for v in values)/len(values)<.8:continue
        counts=Counter(v for row in values for v in row)
        splits=[count/len(values) for count in counts.values() if .2<=count/len(values)<=.8]
        if splits:options.append((max(2*p*(1-p) for p in splits),-order,axis,question))
    if not options:return None,None
    best=max(options);return best[2],best[3]
