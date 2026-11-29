import unittest
from unittest.mock import patch
from collections import Counter
from app.discovery import readiness_metrics as metrics

class AggregateTests(unittest.TestCase):
    def test_finite_reasons_axes_and_no_actor_or_content_retained(self):
        with patch.object(metrics,'_counts',Counter()),patch.object(metrics,'_evaluations',0):
            metrics.observe({'policy_version':'candidate-support-v1','missing_reasons':['insufficient_candidate_support','PRIVATE_TEXT'],'question_axis':'duration','user_id':'PRIVATE_USER','support':[{'content_id':'PRIVATE_CONTENT'}]},committed=True)
            metrics.observe({'policy_version':'candidate-support-v1','ready':True},replay=True)
            snapshot=metrics.snapshot()
            self.assertEqual(snapshot['counts'],{'committed:insufficient_candidate_support':1,'committed:question:duration':1,'replay:ready':1})
            self.assertNotIn('PRIVATE',str(snapshot))
            metrics.observe({'policy_version':'dimensions-v2','ready':True})
            self.assertEqual(metrics.snapshot()['evaluations'],2)
