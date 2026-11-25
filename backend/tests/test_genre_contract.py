import unittest
from app.discovery.genres import genre_id,genre_keys,genre_label,matching_name,genre_options

class GenreContractTests(unittest.TestCase):
 def test_translations_have_one_identity_and_label(self):
  for a,b in [('Animation','Animazione'),('Science Fiction','Fantascienza'),('Mystery','Mistero')]:
   self.assertEqual(genre_id(a),genre_id(b));self.assertEqual(genre_keys(a),genre_keys(b));self.assertEqual(genre_label(a),genre_label(b))
 def test_compound_is_distinct_from_its_atoms_and_exact_aliases_are_equivalent(self):
  self.assertEqual(genre_id('Action & Adventure'),genre_id('Azione e avventura'))
  self.assertNotEqual(genre_id('Action'),genre_id('Action & Adventure'))
  self.assertIsNone(matching_name('Action',['Action & Adventure']))
  self.assertEqual(matching_name('Azione e avventura',['Action & Adventure']),'Action & Adventure')
 def test_category_metadata_is_merged_only_for_the_same_concept(self):
  options=genre_options([{'name':'Animation','types':['movie']},{'name':'Animazione','types':['series']},{'name':'Action & Adventure','types':['tv']},{'name':'Action','types':['movie']}])
  self.assertEqual(len(options),3)
  animation=next(x for x in options if x['key']==genre_id('Animation'))
  self.assertEqual(set(animation['categories']),{'movie','tv'});self.assertEqual(len(animation['aliases']),2)
 def test_existing_ranking_expansion_is_preserved(self):
  self.assertEqual(genre_keys('Action & Adventure'),{'action','adventure'})
  self.assertEqual(genre_keys('Sci-Fi & Fantasy'),{'fantascienza','fantasy'})
