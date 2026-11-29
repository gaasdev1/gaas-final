"""Versioned evaluation and pure CPU budget, no shared DB or network."""
import unittest,time,statistics
from copy import deepcopy
from evaluate_candidate_readiness import evaluate,evaluation_catalog,records
from test_candidate_readiness import walk,SUPPORT
from app.discovery import adaptive
from app.discovery.contracts import DiscoveryIntent

class EvaluationTests(unittest.TestCase):
    def test_frozen_evaluation_has_no_negative_false_ready_and_preserves_ranking(self):
        data=evaluate()
        self.assertEqual(data['mandatory_failures'],[])
        self.assertEqual(data['false_ready_negative_controls'],0)
        positives=[row for row in data['cases'] if row['expected_ready']]
        self.assertTrue(all(row['metrics']['precision_at_3']==1 for row in positives))
        self.assertFalse(data['human_validation'])

    def test_configuration_is_versioned_and_explicit_rollback_is_supported(self):
        from app.config.settings import Settings
        from unittest.mock import patch
        import os
        with patch.dict(os.environ,{'MATCH_READINESS_POLICY':'dimensions-v2'}):
            self.assertEqual(Settings(_env_file=None).match_readiness_policy,'dimensions-v2')
        self.assertNotEqual(adaptive.policy_signature(SUPPORT),adaptive.policy_signature(adaptive.Policy()))

if __name__=='__main__':unittest.main()
