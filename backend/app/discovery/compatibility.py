"""Versioned affinity index, not a probability or a replacement for readiness.

Fixed channel weights keep missing channels neutral rather than inflating scores.
Evidence is owned/current, collapsed by title, and never supports itself.
Only operation-local sparse indexes are retained.
"""
from collections import defaultdict
from math import sqrt
from functools import lru_cache
from copy import deepcopy
import hashlib,json

from app.discovery.genres import genre_keys
from app.discovery.candidate_support import identity, GENERIC_KEYWORDS

VERSION = 'compatibility-v2'
WEIGHT_VARIANTS = {'A': {'request': .35, 'declared': .20, 'watched': .25, 'session': .15, 'saved': .05}, 'B': {'request': .30, 'declared': .20, 'watched': .30, 'session': .15, 'saved': .05}, 'C': {'request': .25, 'declared': .25, 'watched': .30, 'session': .15, 'saved': .05}}
WEIGHTS = WEIGHT_VARIANTS['B']
SUPPORT_RULES = {'positive_titles': 2, 'margin': 2, 'positive_share': .75, 'genre_cosine': .5, 'keyword_cosine': .25, 'shared_keywords': 2}
LABELS = {
    'request': 'Coerenza con la richiesta attuale',
    'declared': 'Affinità con i generi del tuo profilo',
    'watched': 'Somiglianza con i contenuti giudicati dopo la visione',
    'session': 'Somiglianza con interessi pertinenti e scarti di questa ricerca',
    'saved': 'Somiglianza con i contenuti salvati nel Vault',
}


def keys(values):
    return set().union(*(genre_keys(v) for v in values)) if values else set()


@lru_cache(maxsize=4096)
def _thematic(genres,tags):
    canonical=frozenset(keys(genres))
    return canonical,frozenset(tags)-GENERIC_KEYWORDS-canonical

def thematic(card, intent=None):
    # Public metadata only. Versioned by exact canonical input, bounded cache;
    # no user, intent, score or readiness is retained across operations.
    genres,tags=_thematic(tuple(sorted(set(card.get('genres') or []))),tuple(sorted({str(t).strip().casefold() for t in card.get('tags',[]) if str(t).strip()})))
    requested=keys(intent.genres) if intent else set()
    return {'genres':genres & requested if requested else genres,'keywords':tags}


def similarity(a, b):
    # Context alone never establishes thematic similarity. Repeated tags are sets.
    numerator = denominator = 0.
    for axis, weight in (('genres', .7), ('keywords', .3)):
        left, right = a[axis], b[axis]
        if left and right:
            numerator += weight * len(left & right) / sqrt(len(left) * len(right))
            denominator += weight
    return numerator / denominator if denominator else 0.


class CompatibilityIndex:
    def __init__(self, cards, prefs, intent, signals=(), decisions=(), consumed=(), weights=None, *, prioritize_current_search=False):
        self.intent, self.prefs = intent, prefs
        self.weights = dict(weights or WEIGHTS)
        self.cards = {str(c['id']): c for c in cards}
        self._requested=keys(intent.genres)
        self._full_features = {key: thematic(c) for key,c in self.cards.items()} if prioritize_current_search else {}
        self.features = ({key: {'genres':f['genres'] & self._requested if self._requested else f['genres'], 'keywords':f['keywords']}
                          for key,f in self._full_features.items()} if self._full_features
                         else {key: thematic(c,intent) for key,c in self.cards.items()})
        self._theme_inputs={key:(tuple(c.get('genres') or []),tuple(c.get('tags') or [])) for key,c in self.cards.items()}
        self._identity_inputs={key:(c.get('title'),c.get('release_year'),c.get('content_type')) for key,c in self.cards.items()}
        self._identities={key:identity(c) for key,c in self.cards.items()}
        from app.discovery.ranking import MOOD_GENRES
        self._moods=keys([g for m in intent.moods for g in MOOD_GENRES[m]])
        self._liked,self._avoided=keys(prefs.favorite_genres),keys(prefs.avoid_genres)

        consumed = set(map(str, consumed))
        current_only = intent.personalization == 'current_search'
        current = {str(d['content_id']): d['decision_kind'] for d in decisions}
        inherited={str(d['content_id']) for d in decisions if d.get('inherited')}
        records = {} if current_only else {str(d['content_id']): d for d in signals}
        # Session actions override an older interest; explicit current judgments win.
        for key, kind in current.items():
            old = records.get(key, {})
            if old.get('decision_kind') not in ('watched_liked', 'watched_disliked'):
                records[key] = {**old, 'content_id': key, 'decision_kind': kind}
        grouped = {}
        for key, record in records.items():
            if key not in self.cards:
                continue
            kind = record.get('decision_kind')
            if kind in ('watched_liked', 'watched_disliked'):
                channel, sign, priority = 'watched', (1 if kind == 'watched_liked' else -1), 3
            elif key not in consumed and (kind in ('interested','superlike') or key in current and kind=='not_now'):
                channel, sign, priority = 'session', (-1 if kind == 'not_now' else 1), 2
            elif key not in consumed and record.get('saved'):
                channel, sign, priority = 'saved', 1, 1
            else:
                continue
            canonical = identity(self.cards[key])
            old = grouped.get(canonical)
            # Conflicting duplicate identities resolve adversely at equal priority.
            if old is None or (priority, -sign) > (old['priority'], -old['sign']) or (priority,-sign)==(old['priority'],-old['sign']) and key<old['id']:
                grouped[canonical] = {'id': key, 'identity': canonical, 'channel': channel,
                                      'sign': sign, 'priority': priority,'historical':not current_only and (channel=='watched' or key not in current or key in inherited)}
        if intent.personalization != 'usual':
            grouped = {k: v for k, v in grouped.items() if v['channel'] == 'session'}
        self.anchors = list(grouped.values())
        self.by_identity = grouped
        self.current_themes = {}
        if prioritize_current_search:
            # A compatible refinement of the same Chat direction keeps its own
            # decisions. General history and watched judgments still break ties.
            current_anchors = [a for a in self.anchors if a['channel']=='session' and a['id'] in current]
            if any(a['sign']>0 for a in current_anchors):
                self.current_themes = {a['id']: self._distinguishing_theme(self.cards[a['id']]) for a in current_anchors}
        digest_intent=intent.model_dump(mode='json')
        digest_metadata=self._full_features or self.features
        anchors=sorted((a['id'],a['channel'],a['sign']) for a in self.anchors)
        if prioritize_current_search:
            # A change in the source or distinguishing metadata must revalidate READY.
            digest_intent['prioritize_current_search']=True
            anchors=sorted((a['id'],a['channel'],a['sign'],a['historical'],a['id'] in self.current_themes) for a in self.anchors)
        # Hard profile exclusions are already in the effective intent. Changes
        # to unused tastes must not reset proposal stability in this mode.
        digest_preferences={} if current_only else prefs.model_dump(mode='json')
        self.digest=hashlib.sha256(json.dumps({'version':VERSION,'weights':self.weights,'rules':SUPPORT_RULES,'intent':digest_intent,'preferences':digest_preferences,'anchors':anchors,'metadata':[(k,{axis:sorted(values) for axis,values in f.items()}) for k,f in sorted(digest_metadata.items())],'consumed':sorted(consumed)},sort_keys=True).encode()).hexdigest()
        self.inverted = defaultdict(set)
        for n, anchor in enumerate(self.anchors):
            for axis, values in self.features[anchor['id']].items():
                for value in values:
                    self.inverted[(axis, value)].add(n)
        self.counts = {channel: sum(a['channel'] == channel for a in self.anchors)
                       for channel in ('watched', 'session', 'saved')}
        # Operation-local only: identical thematic surfaces repeat across titles.
        # The owned anchor remains part of the key so self-support is excluded.
        self._scores, self._supports = {}, {}
        self._memo_enabled = False

    def _theme(self,card):
        key=str(card['id'])
        if self._theme_inputs.get(key)==(tuple(card.get('genres') or []),tuple(card.get('tags') or [])):
            return self.features[key]
        return thematic(card,self.intent)

    def _distinguishing_theme(self, card):
        key=str(card['id'])
        cached=self._theme_inputs.get(key)==(tuple(card.get('genres') or []),tuple(card.get('tags') or []))
        theme=self._full_features[key] if cached else thematic(card)
        # A genre already required of every candidate is not an extra clue.
        return {'genres':theme['genres']-self._requested,'keywords':theme['keywords']}

    def _identity(self,card):
        key=str(card['id'])
        if self._identity_inputs.get(key)==(card.get('title'),card.get('release_year'),card.get('content_type')):
            return self._identities[key]
        return identity(card)

    def _surface_key(self, card):
        f = self._theme(card)
        own = self._identity(card)
        return (f['genres'], f['keywords'], own if own in self.by_identity else None)

    def score(self, card):
        if not self._memo_enabled:
            return self._score(card)
        key = (*self._surface_key(card), card.get('content_type'),
               card.get('runtime_minutes'), card.get('episode_runtime_minutes'),
               card.get('language'), card.get('release_year'), bool(card.get('availability')))
        if self.current_themes:
            key=(*key,self._distinguishing_theme(card)['genres'])
        if key not in self._scores:
            self._scores[key] = self._score(card)
        value=self._scores[key]
        return {**value,'components':[dict(c) for c in value['components']],
                'reasons':list(value['reasons']),'evidence_counts':dict(value['evidence_counts'])}

    def _score(self, card):
        f = self._theme(card)
        values, known = dict.fromkeys(self.weights, 0.), set()
        requested = self._requested
        request = []
        if requested and f['genres']:
            request.append(len(requested & f['genres']) / sqrt(len(requested)*len(f['genres'])))
        moods = self._moods
        if moods and f['genres']:
            request.append(float(bool(moods & f['genres'])))
        # Callers pass hard-filtered candidates. Verified constraints have explicit
        # checks here too, so absent metadata is not rewarded as a known match.
        minutes = card.get('runtime_minutes') if card.get('content_type') == 'movie' else card.get('episode_runtime_minutes')
        if self.intent.max_minutes is not None and minutes is not None:
            request.append(1. if 0 < minutes <= self.intent.max_minutes else -1.)
        if self.intent.languages and card.get('language'):
            request.append(1. if card['language'] in self.intent.languages else -1.)
        year = card.get('release_year')
        if (self.intent.min_year or self.intent.max_year) and year:
            request.append(1. if (not self.intent.min_year or year >= self.intent.min_year) and
                           (not self.intent.max_year or year <= self.intent.max_year) else -1.)
        if self.intent.platform_required and card.get('availability'):
            # hard_match already verifies provider, region, mode and freshness.
            request.append(1.)
        if request:
            known.add('request'); values['request'] = sum(request) / len(request)
        if self.intent.personalization == 'usual' and f['genres']:
            liked, avoided = self._liked, self._avoided
            if liked or avoided:
                known.add('declared')
                values['declared'] = (len(f['genres'] & liked) - len(f['genres'] & avoided)) / len(f['genres'])
        hits = set()
        for axis, tokens in f.items():
            for token in tokens:
                hits.update(self.inverted.get((axis, token), ()))
        best = defaultdict(list);evidence_counts=dict.fromkeys(self.counts,0)
        own = self._identity(card)
        current_theme=self._distinguishing_theme(card) if self.current_themes else None
        for n in hits:
            anchor = self.anchors[n]
            if anchor['identity'] == own:
                continue
            evidence_counts[anchor['channel']]+=1
            value = similarity(f, self.features[anchor['id']])
            bucket = best[(anchor['channel'], anchor['sign'])]
            bucket.append(value); bucket.sort(reverse=True)
            del bucket[2:]
            if current_theme is not None and anchor['id'] in self.current_themes:
                bucket=best[('current_search',anchor['sign'])]
                bucket.append(similarity(current_theme,self.current_themes[anchor['id']]))
                bucket.sort(reverse=True)
                del bucket[2:]
        if f['genres'] or f['keywords']:
            for channel, count in self.counts.items():
                own_anchor = self.by_identity.get(own)
                external = count - int(bool(own_anchor and own_anchor['channel'] == channel))
                if external and any(best[(channel,sign)] for sign in (1,-1)):
                    known.add(channel)
                    # At most two strongest external titles per sign: separate
                    # taste families do not dilute one another. One anchor alone
                    # supplies only half of a fully corroborated channel.
                    positive = sum(best[(channel, 1)]) / 2
                    negative = sum(best[(channel, -1)]) / 2
                    values[channel] = max(-1., min(1., positive - negative))
        components = [{'source': source, 'value': round(values[source], 6),
                       'weight': weight, 'points': round(50 * weight * values[source], 6),
                       'known': source in known, 'reason': LABELS[source]}
                      for source, weight in self.weights.items()]
        index = round(max(0., min(100., 50 + sum(c['points'] for c in components))), 1) if known else None
        positives = sorted((c for c in components if c['points'] > 0), key=lambda c: -c['points'])
        negatives = sorted((c for c in components if c['points'] < 0), key=lambda c: c['points'])
        reasons = [c['reason'] for c in positives[:2]] + [c['reason'] + ': segnali contrari' for c in negatives[:1]]
        result={'version': VERSION, 'value': index, 'scale': 100, 'calibrated_probability': False,
                'coverage': round(sum(self.weights[k] for k in known), 2),
                'components': components, 'evidence_counts': evidence_counts,
                'reasons': reasons or ['Dati insufficienti per riconoscere un’affinità personale']}
        if current_theme is not None:
            result['_current_search_score']=round((sum(best[('current_search',1)])-sum(best[('current_search',-1)]))/2,6)
        return result

    def support(self, card):
        if not self._memo_enabled:
            return self._support(card)
        key = self._surface_key(card)
        if key not in self._supports:
            self._supports[key] = self._support(card)
        value=self._supports[key]
        copy_anchors=lambda entries:[{**a,'shared':{axis:list(values) for axis,values in a['shared'].items()}} for a in entries]
        return {**value,'content_id':str(card['id']),
                'positive_anchors':copy_anchors(value['positive_anchors']),
                'contrary_anchors':copy_anchors(value['contrary_anchors'])}

    def _support(self, card):
        f=self._theme(card);own=self._identity(card);hits=set()
        for axis,tokens in f.items():
            for token in tokens:hits.update(self.inverted.get((axis,token),()))
        positive=[];negative=[];weak=0;historical_positive=0;p=contrary=0
        for n in hits:
            anchor=self.anchors[n]
            if anchor['identity']==own:continue
            other=self.features[anchor['id']]
            cosine=lambda a,b:len(a&b)/sqrt(len(a)*len(b)) if a and b else 0
            shared=f['keywords']&other['keywords']
            related=(cosine(f['genres'],other['genres'])>=SUPPORT_RULES['genre_cosine'] or len(shared)>=SUPPORT_RULES['shared_keywords'] and cosine(f['keywords'],other['keywords'])>=SUPPORT_RULES['keyword_cosine'])
            if not related:continue
            if anchor['channel']!='saved' and anchor['sign']>0 and anchor['historical']:historical_positive+=1
            if anchor['channel']=='saved':
                weak+=1
                continue
            if anchor['sign']>0:p+=1
            else:contrary+=1
            entries=positive if anchor['sign']>0 else negative
            if len(entries)<8:
                entries.append({'content_id':anchor['id'],'shared':{'genres':sorted(f['genres']&other['genres'])[:6],'keywords':sorted(shared)[:6]}})
        return {'content_id':str(card['id']),'supported':p>=SUPPORT_RULES['positive_titles'] and p-contrary>=SUPPORT_RULES['margin'] and p/max(1,p+contrary)>=SUPPORT_RULES['positive_share'],
                'external_positive_titles':p,'contrary_titles':contrary,'weak_saved_titles':weak,'historical_positive_titles':historical_positive,'positive_anchors':positive,'contrary_anchors':negative}

    def order(self, ranked):
        # Copying cached payloads costs more than matching small candidate sets.
        # This execution-only threshold never changes evidence or readiness.
        self._memo_enabled = len(ranked) >= 500
        output = []
        current_scores = {}
        for card in ranked:
            index = self.score(card)
            if self.current_themes:
                current_scores[card['id']]=index.pop('_current_search_score')
            support = self.support(card)
            index['evidence_revision']=self.digest
            index['sufficiency']='supported' if support['supported'] else 'limited'
            affinity = {**card['affinity'], 'legacy_score': card['affinity']['score'],
                        'score': index['value'] if index['value'] is not None else 0.,
                        'compatibility': index, 'support': support, 'reasons': index['reasons'],
                        'version':VERSION, 'contributions':[{'source':c['source'],'value':c['points'],'reason':c['reason']} for c in index['components'] if c['points']]}
            output.append({**card, 'affinity': affinity})
        # Stable ID is the final tie break; a direct Like does not outrank
        # an equally compatible novel title. Popularity is not affinity.
        interested = {a['identity'] for a in self.anchors if a['channel'] == 'session' and a['sign'] > 0}
        return sorted(output, key=lambda c: (-current_scores.get(c['id'],0), -c['affinity']['score'], identity(c) in interested, str(c['id'])))
