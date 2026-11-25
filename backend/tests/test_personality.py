import unittest
from app.discovery.personality import identities

class PersonalityTests(unittest.TestCase):
    def row(self, n, genres, kind='watched_liked'):
        return {'content_id':str(n),'genres':genres,'decision_kind':kind}
    def test_distinct_positive_consumption_only(self):
        rows=[self.row(i,['Animation','Animazione']) for i in range(5)]
        rows += [rows[0],self.row(8,['Mystery'],'interested'),self.row(9,['Mystery'],'watched_disliked')]
        value=identities(rows)
        self.assertEqual(len(value),1)
        self.assertEqual(value[0]['count'],5)
        self.assertEqual(value[0]['known_positive_total'],5)
    def test_ratio_and_unknown_denominator(self):
        rows=[self.row(i,['Animation']) for i in range(5)]+[self.row(i,['Drama']) for i in range(5,13)]+[self.row(99,[])]
        self.assertFalse(any(x['genre']=='animation' for x in identities(rows)))
        rows.pop(12)
        self.assertTrue(any(x['genre']=='animation' for x in identities(rows)))
    def test_changed_and_removed_judgments_recompute(self):
        rows=[self.row(i,['Mystery']) for i in range(5)]
        self.assertTrue(identities(rows))
        rows[0]['decision_kind']='watched_disliked'
        self.assertEqual(identities(rows),[])
        self.assertEqual(identities(rows[1:]),[])
