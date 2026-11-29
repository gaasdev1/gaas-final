"""Versioned affinity index, not a probability or a replacement for readiness.

Fixed channel weights keep missing channels neutral rather than inflating scores.
Evidence is owned/current, collapsed by title, and never supports itself.
Only operation-local sparse indexes are retained.
"""
from collections import defaultdict
from math import sqrt

from app.discovery.genres import genre_keys
from app.discovery.candidate_support import identity

VERSION = 'compatibility-v1'
WEIGHTS = {'request': .35, 'declared': .20, 'watched': .25, 'session': .15, 'saved': .05}
LABELS = {
    'request': 'Coerenza con la richiesta attuale',
    'declared': 'Affinità con i generi del tuo profilo',
    'watched': 'Somiglianza con i contenuti giudicati dopo la visione',
    'session': 'Somiglianza con interessi e scarti di questa ricerca',
    'saved': 'Somiglianza con i contenuti salvati nel Vault',
}


def keys(values):
    return set().union(*(genre_keys(v) for v in values)) if values else set()


def thematic(card):
    return {'genres': keys(card.get('genres', [])),
            'keywords': {str(t).strip().casefold() for t in card.get('tags', []) if str(t).strip()}}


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
    def __init__(self, cards, prefs, intent, signals=(), decisions=(), consumed=()):
        self.intent, self.prefs = intent, prefs
        self.cards = {str(c['id']): c for c in cards}
        self.features = {key: thematic(c) for key, c in self.cards.items()}
        consumed = set(map(str, consumed))
        current = {str(d['content_id']): d['decision_kind'] for d in decisions}
        records = {str(d['content_id']): d for d in signals}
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
            elif key not in consumed and key in current and kind in ('interested', 'superlike', 'not_now'):
                channel, sign, priority = 'session', (-1 if kind == 'not_now' else 1), 2
            elif key not in consumed and record.get('saved'):
                channel, sign, priority = 'saved', 1, 1
            else:
                continue
            canonical = identity(self.cards[key])
            old = grouped.get(canonical)
            # Conflicting duplicate identities resolve adversely at equal priority.
            if old is None or (priority, -sign) > (old['priority'], -old['sign']):
                grouped[canonical] = {'id': key, 'identity': canonical, 'channel': channel,
                                      'sign': sign, 'priority': priority}
        if intent.personalization == 'explore':
            grouped = {k: v for k, v in grouped.items() if v['channel'] == 'session'}
        self.anchors = list(grouped.values())
        self.by_identity = grouped
        self.inverted = defaultdict(set)
        for n, anchor in enumerate(self.anchors):
            for axis, values in self.features[anchor['id']].items():
                for value in values:
                    self.inverted[(axis, value)].add(n)
        self.counts = {channel: sum(a['channel'] == channel for a in self.anchors)
                       for channel in ('watched', 'session', 'saved')}

    def score(self, card):
        f = thematic(card)
        values, known = dict.fromkeys(WEIGHTS, 0.), set()
        requested = keys(self.intent.genres)
        request = []
        if requested and f['genres']:
            request.append(float(bool(requested & f['genres'])))
        from app.discovery.ranking import MOOD_GENRES
        moods = keys([g for m in self.intent.moods for g in MOOD_GENRES[m]])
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
        if self.intent.personalization != 'explore' and f['genres']:
            liked, avoided = keys(self.prefs.favorite_genres), keys(self.prefs.avoid_genres)
            if liked or avoided:
                known.add('declared')
                values['declared'] = (len(f['genres'] & liked) - len(f['genres'] & avoided)) / len(f['genres'])
        hits = set()
        for axis, tokens in f.items():
            for token in tokens:
                hits.update(self.inverted.get((axis, token), ()))
        best = defaultdict(list)
        own = identity(card)
        for n in hits:
            anchor = self.anchors[n]
            if anchor['identity'] == own:
                continue
            value = similarity(f, self.features[anchor['id']])
            bucket = best[(anchor['channel'], anchor['sign'])]
            bucket.append(value); bucket.sort(reverse=True)
            del bucket[2:]
        if f['genres'] or f['keywords']:
            for channel, count in self.counts.items():
                own_anchor = self.by_identity.get(own)
                external = count - int(bool(own_anchor and own_anchor['channel'] == channel))
                if external:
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
                      for source, weight in WEIGHTS.items()]
        index = round(max(0., min(100., 50 + sum(c['points'] for c in components))), 1) if known else None
        positives = sorted((c for c in components if c['points'] > 0), key=lambda c: -c['points'])
        negatives = sorted((c for c in components if c['points'] < 0), key=lambda c: c['points'])
        reasons = [c['reason'] for c in positives[:2]] + [c['reason'] + ': segnali contrari' for c in negatives[:1]]
        return {'version': VERSION, 'value': index, 'scale': 100, 'calibrated_probability': False,
                'coverage': round(sum(WEIGHTS[k] for k in known), 2),
                'components': components, 'evidence_counts': self.counts,
                'reasons': reasons or ['Dati insufficienti per riconoscere un’affinità personale']}

    def order(self, ranked):
        output = []
        for card in ranked:
            index = self.score(card)
            affinity = {**card['affinity'], 'legacy_score': card['affinity']['score'],
                        'score': index['value'] if index['value'] is not None else 0.,
                        'compatibility': index, 'reasons': index['reasons']}
            output.append({**card, 'affinity': affinity})
        # Existing deterministic order is the final tie break; a direct Like does
        # not outrank an equally compatible novel title.
        interested = {a['identity'] for a in self.anchors if a['channel'] == 'session' and a['sign'] > 0}
        return sorted(output, key=lambda c: (-c['affinity']['score'], identity(c) in interested))
