import unittest,json,hashlib
from uuid import uuid4
from app.discovery.contracts import ChatRequest
from app.discovery.chat_focus import explicit_search
from app.discovery.chat_operations import payload_digest

class ChatFocusRulesTests(unittest.TestCase):
 def test_precise_duration_answer_preserves_every_other_intent_field(self):
  from app.discovery.chat_focus import explicit_duration_refinement
  from app.discovery.contracts import DiscoveryIntent
  old=DiscoveryIntent(genres=['Drama'],moods=['riflessivo'],languages=['it'],personalization='explore').model_dump(mode='json')
  for message in ['120 minuti','Massimo 120 minuti.','Per questa ricerca ho al massimo 120 minuti. Mantieni gli altri criteri e non modificare i miei gusti permanenti.']:
   result=explicit_duration_refinement(message,old).model_dump(mode='json')
   self.assertEqual(result,{**old,'max_minutes':120})
  for message in ['Non 120 minuti','120 minuti ma cambia genere','120 minuti, anzi 90','500 minuti']:
   self.assertIsNone(explicit_duration_refinement(message,old))
 def test_explicit_genre_duration_grammar_starts_with_clean_temporary_criteria(self):
  old={'category':'movie','genres':['Horror'],'languages':['ko'],'max_minutes':150}
  for message,genre in [("Voglio film d'animazione sotto 90 minuti.",'Animation'),('Nuova ricerca, solo commedie sotto 90 minuti.','Comedy')]:
   value=explicit_search(message,old,{'genres':['Animation','Comedy','Horror']})
   self.assertEqual(value.genres,[genre]);self.assertEqual(value.max_minutes,90);self.assertEqual(value.languages,[])
 def test_negation_correction_or_unknown_constraints_are_left_to_ai(self):
  for message in ['Non voglio animazione sotto 90 minuti','Voglio animazione sotto 90 minuti, anzi thriller','Animazione sotto 90 minuti ma non italiana','Animazione sotto 500 minuti']:
   self.assertIsNone(explicit_search(message,{'category':'movie'},{'genres':['Animation']}))
 def test_new_optional_fields_do_not_change_legacy_operation_digest(self):
  payload=ChatRequest(request_id=uuid4(),version=1,message='TEST')
  legacy=payload.model_dump(mode='json',exclude={'request_id','focus','resolve_focus_request_id'})
  expected=hashlib.sha256(json.dumps(legacy,sort_keys=True).encode()).hexdigest()
  self.assertEqual(payload_digest(payload),expected)
