"""Offline characterization of varied tastes; synthetic catalog, no DB/network.

Run with PYTHONPATH=backend;backend/tests. --output writes sanitized evidence.
Relevance is a fixture label, NOT a validated prediction of user satisfaction.
"""
import argparse
import json
import unittest
from collections import Counter
from pathlib import Path

from app.discovery import adaptive, guided
from app.discovery.contracts import DiscoveryIntent
from app.discovery.ranking import hard_match
from test_algorithm_audit import NOW, card, evaluate


def catalog():
    return [card(f'{g}-{i}', genres=[["Drama", "Comedy", "Action", "Horror"][g]],
                 tags=[f'group_{g}'], language=['it', 'en', 'fr', 'es'][g],
                 runtime_minutes=[70, 100, 130, 160][g], release_year=1980+10*g,
                 release_date=f'{1980+10*g}-01-01')
            for g in range(4) for i in range(30)]


def decisions(groups, negatives=()):
    counts = Counter()
    result = []
    for kind, values in [('interested', groups), ('not_now', negatives)]:
        for group in values:
            index = counts[group]
            counts[group] += 1
            result.append({'content_id': f'{group}-{index}', 'decision_kind': kind})
    return result


def run_case(ds, relevant, intent=None, cards=None):
    cards = cards if cards is not None else catalog()
    previous = None
    first_ready = None
    for length in range(1, len(ds)+1):
        result = evaluate(cards, ds[:length], intent=intent, previous=previous)
        previous = result['progress']
        if previous['ready'] and first_ready is None:
            first_ready = length
    observed = {d['content_id'] for d in ds}
    held_out = [c for c in result['after_diversity'] if c['id'] not in observed][:3]
    eligible = [c for c in cards if c['id'] not in observed and
                (not intent or hard_match(c, intent, 'IT', 14, now=NOW))]
    positive = [adaptive.features(next(c for c in cards if c['id'] == d['content_id']))
                for d in ds if d['decision_kind'] == 'interested']
    return {
        'decisions': len(ds), 'interests': result['eligible_interests'],
        'eligible': result['eligible'], 'dimensions': previous['dimensions'],
        'stable_updates': previous['stable_updates'], 'ready': previous['ready'],
        'first_ready_at': first_ready, 'missing': result['missing'],
        'question': previous['question'],
        'actual_result_top3': [c['id'] for c in result['after_diversity'][:3]],
        'maximum_positive_share': {axis: max(Counter(v for f in positive for v in f[axis]).values(), default=0)/max(1, len(positive)) for axis in adaptive.features({})},
        'held_out_top3': [c['id'] for c in held_out],
        'synthetic_precision_at_3': sum(int(c['id'].split('-')[0]) in relevant for c in held_out)/max(1, len(held_out)),
        'synthetic_pool_relevance': sum(int(c['id'].split('-')[0]) in relevant for c in eligible)/max(1, len(eligible)),
    }


def cases():
    balanced = decisions([0, 1, 0, 1, 0, 1], [2, 3])
    four = decisions([0, 1, 2, 3, 0, 1, 2, 3])
    shared = [dict(c, language='it', runtime_minutes=90)
              if c['id'].startswith(('0-', '1-')) else c for c in catalog()]
    return {
        'concentrated': run_case(decisions([0]*3, [1, 2, 3, 1, 2]), {0}),
        'different_concentrated_taste': run_case(decisions([3]*3, [0, 1, 2, 0, 1]), {3}),
        'two_balanced_tastes': run_case(balanced, {0, 1}),
        'two_tastes_shared_dimensions': run_case(balanced, {0, 1}, cards=shared),
        'four_balanced_tastes': run_case(four, {0, 1, 2, 3}),
        'one_actual_answer': run_case(balanced, {0, 1}, DiscoveryIntent(max_minutes=110)),
        'two_actual_answers': run_case(balanced, {0, 1}, DiscoveryIntent(genres=['Drama', 'Comedy'], max_minutes=110)),
        'broad_nonselective_answers': run_case(four, {0, 1, 2, 3}, DiscoveryIntent(max_minutes=360, min_year=1900)),
        'more_balanced_swipes': run_case(decisions([0, 1]*12, [2, 3]*4), {0, 1}),
        'only_discards': run_case(decisions([], [0, 1, 2, 3]*2), {0}),
    }


class VariedEvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.data = cases()

    def test_concentrated_positive_and_negative_control(self):
        self.assertTrue(self.data['concentrated']['ready'])
        self.assertTrue(self.data['different_concentrated_taste']['ready'])
        self.assertFalse(self.data['only_discards']['ready'])
        self.assertIn('interests', self.data['only_discards']['missing'])

    def test_varied_genres_can_be_ready_when_other_dimensions_have_support(self):
        case = self.data['two_tastes_shared_dimensions']
        self.assertTrue(case['ready'])
        self.assertEqual(case['dimensions'], ['duration', 'language'])
        self.assertEqual(case['synthetic_precision_at_3'], 1)

    def test_balanced_tastes_are_blocked_by_dimensions_despite_synthetic_relevance(self):
        for key in ['two_balanced_tastes', 'four_balanced_tastes', 'more_balanced_swipes']:
            case = self.data[key]
            self.assertFalse(case['ready'], key)
            self.assertEqual(case['dimensions'], [], key)
            self.assertEqual(case['synthetic_precision_at_3'], 1, key)
            self.assertGreaterEqual(case['stable_updates'], 2, key)
            self.assertEqual(case['missing'], ['dimensions'], key)

    def test_real_answers_are_not_invented_by_asking(self):
        self.assertTrue(self.data['two_balanced_tastes']['question'])
        self.assertEqual(self.data['two_balanced_tastes']['dimensions'], [])
        self.assertEqual(self.data['one_actual_answer']['dimensions'], ['duration'])
        self.assertFalse(self.data['one_actual_answer']['ready'])
        self.assertTrue(self.data['two_actual_answers']['ready'])
        self.assertLess(self.data['two_actual_answers']['eligible'], self.data['two_balanced_tastes']['eligible'])

    def test_nonselective_explicit_fields_are_not_utility_validation(self):
        broad = self.data['broad_nonselective_answers']
        self.assertTrue(broad['ready'])
        self.assertEqual(broad['eligible'], self.data['four_balanced_tastes']['eligible'])

    def test_two_interests_do_not_yet_infer_dimensions(self):
        result = evaluate(catalog(), decisions([0, 0], [1, 2, 3, 1, 2, 3]))
        self.assertEqual(result['eligible_interests'], 2)
        self.assertEqual(result['progress']['dimensions'], [])
        self.assertFalse(result['progress']['ready'])

    def test_reads_cannot_invent_stability(self):
        cards = catalog(); ds = decisions([0]*3, [1, 2, 3, 1, 2])
        result = evaluate(cards, ds)
        repeated = adaptive.readiness(ds, cards, result['after_diversity'], DiscoveryIntent(),
                                      result['progress'], advance_stability=False)
        self.assertEqual(repeated['stable_updates'], result['progress']['stable_updates'])
        self.assertEqual(repeated['ready'], result['progress']['ready'])


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--output')
    args, remaining = parser.parse_known_args()
    if args.output:
        from dataclasses import asdict
        Path(args.output).write_text(json.dumps({'configured_policy': asdict(guided.current_policy()),
            'cases': cases(), 'synthetic_only': True}, indent=2), encoding='utf-8')
    else:
        unittest.main(argv=[__file__, *remaining])
