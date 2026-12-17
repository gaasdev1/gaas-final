import unittest,os
from unittest.mock import patch
from datetime import date, datetime, timedelta, timezone
from types import SimpleNamespace
from pydantic import ValidationError
from sqlalchemy import text
from app.discovery.contracts import DiscoveryIntent,DurablePreferences
from app.discovery.catalog_filters import chat_filter_operation
from app.discovery.catalog import audience_rating,availability_presentation,catalog_query,ranking_cards,serialize_rows
from app.discovery.ranking import hard_match
from app.discovery.store import effective_intent
from test_compatibility_sessions import CompatibilitySessionTests

class FilterRules(unittest.TestCase):
 def test_old_local_offer_retains_verification_date_without_exposing_old_link(self):
  now=datetime(2026,12,13,tzinfo=timezone.utc)
  settings=SimpleNamespace(discovery_region='IT',discovery_availability_max_days=14)
  old=(now-timedelta(days=15)).isoformat()
  base={'source':'tmdb/justwatch','region':'IT','mode':'rent','checked_at':old,'url':'https://example.test/old'}
  foreign={**base,'region':'US','checked_at':now.isoformat()}
  stale=availability_presentation([base,foreign],settings,now)
  self.assertEqual(stale['availability_status'],'stale')
  self.assertEqual(stale['availability_checked_at'],old)
  self.assertEqual(stale['availability'],[])
  current={**base,'checked_at':now.isoformat(),'mode':'buy'}
  verified=availability_presentation([base,foreign,current],settings,now)
  self.assertEqual(verified['availability_status'],'verified')
  self.assertEqual(verified['availability'],[current])
  self.assertEqual(availability_presentation([foreign],settings,now)['availability_status'],'unknown')

 def test_bounds_invalid_values_and_null_reset(self):
  for cls in [DiscoveryIntent,DurablePreferences]:
   for args in [{'min_public_rating':True},{'min_public_rating':-1},{'min_public_rating':10.5},{'min_public_rating':7.1},{'min_public_rating':float('nan')},{'min_year':1899},{'max_year':2101},{'min_year':2020,'max_year':2000}]:
    with self.assertRaises(ValidationError):cls(**args)
   for n in [None,0,.5,9.5,10]:self.assertEqual(cls(min_public_rating=n).min_public_rating,n)
 def test_missing_vote_is_not_zero_or_gaas_compatibility(self):
  card={'id':'x','content_type':'movie','release_date':'2000-01-01','release_year':2000,'is_adult':False,'genres':[],'audience_rating':None,'rating':10,'compatibility_score':100}
  self.assertTrue(hard_match(card,DiscoveryIntent(),'IT',14))
  self.assertFalse(hard_match(card,DiscoveryIntent(min_public_rating=0),'IT',14))
  card['audience_rating']=0;self.assertTrue(hard_match(card,DiscoveryIntent(min_public_rating=0),'IT',14))
  self.assertFalse(hard_match(card,DiscoveryIntent(min_public_rating=.5),'IT',14))
  self.assertIsNone(audience_rating({'source':'tmdb','rating_count':0,'average_rating':0}))
  self.assertEqual(audience_rating({'source':'tmdb','rating_count':2,'average_rating':0}),0)
 def test_shared_sql_and_hard_match_threshold(self):
  sql,args=catalog_query(intent=DiscoveryIntent(min_year=2000,max_year=2020,min_public_rating=7.5),ranking=True)
  self.assertEqual(args['min_public_rating'],7.5);self.assertIn('rating_count>0',sql);self.assertIn('make_date',sql)
 def test_all_catalog_projections_hide_movie_runtime_for_non_movies(self):
  expected="CASE WHEN c.type='movie' THEN m.runtime_minutes END AS runtime_minutes"
  for ranking in (False,True):
   with self.subTest(ranking=ranking):
    sql,_=catalog_query(ranking=ranking,intent=DiscoveryIntent() if ranking else None)
    self.assertIn(expected,sql)
 def test_coexisting_specialized_rows_serialize_only_type_appropriate_runtime(self):
  def card_for(content_type,runtime,episode_runtime):
   row={
    'id':'00000000-0000-0000-0000-000000000123','type':content_type,'title':'Test title',
    'description':'Test description','cover_url':None,'release_date':date(2016,3,4),
    'source':'tmdb','external_id':'67534','official_url':None,'preview_url':None,
    'original_language':'ja','country_code':None,'status':None,'updated_at':None,
    'popularity_score':0,'average_rating':0,'rating_count':0,'is_adult':False,
    'genre_names':[],'tag_names':[],'saved_offers':[],
    'runtime_minutes':runtime,'episode_runtime_minutes':episode_runtime,
   }
   return serialize_rows([row])[0][1]

  series_card=card_for('series',None,8)
  self.assertIsNone(series_card['runtime_minutes'])
  self.assertEqual(series_card['episode_runtime_minutes'],8)
  movie_card=card_for('movie',28,None)
  self.assertEqual(movie_card['runtime_minutes'],28)
  self.assertIsNone(movie_card['episode_runtime_minutes'])
 def test_temporary_chat_keeps_other_criteria_and_requires_consent_for_preferences(self):
  previous=DiscoveryIntent(genres=['Drama'],max_minutes=100,languages=['it']).model_dump(mode='json');prefs=DurablePreferences(min_public_rating=8)
  op=chat_filter_operation('Film dal 1990 al 2020, voto minimo 7,5',previous,prefs)
  self.assertEqual(op.intent.genres,['Drama']);self.assertEqual(op.intent.max_minutes,100);self.assertEqual(op.intent.min_public_rating,7.5)
  reset=chat_filter_operation('Qualsiasi anno e nessuna soglia',op.intent.model_dump(mode='json'),prefs)
  self.assertIsNone(effective_intent(reset.intent,prefs).min_public_rating)
  proposal=chat_filter_operation('Salva nel profilo voto minimo 8',previous,prefs)
  self.assertEqual(proposal.operation,'propose_preference');self.assertIsNone(proposal.intent)
  self.assertEqual(prefs.min_public_rating,8)
 def test_compound_release_search_applies_genre_category_and_years(self):
  previous=DiscoveryIntent(category='tv',genres=['Comedy'],languages=['it']).model_dump(mode='json')
  prefs=DurablePreferences(blocked_genres=['Horror'])
  for message in (
   'Cerco un film d’azione dal 1980 al 1999',
   'Voglio vedere un po’ di film d’azione tra il 1980 e il 1999. Stasera voglio azione.',
   'Anzi ho cambiato idea, fammi vedere solo card di film d’azione dal 1980 al 1999. Stasera voglio azione.',
  ):
   with self.subTest(message=message):
    op=chat_filter_operation(message,previous,prefs,genres=['Action','Comedy'])
    self.assertIsNotNone(op)
    self.assertEqual((op.intent.category,op.intent.genres,op.intent.min_year,op.intent.max_year),('movie',['Action'],1980,1999))
    self.assertEqual(op.intent.languages,['it'])
    self.assertEqual(prefs.blocked_genres,['Horror'])
 def test_range_shortcut_never_swallows_extra_conditions(self):
  previous=DiscoveryIntent(genres=['Comedy']).model_dump(mode='json')
  prefs=DurablePreferences()
  for message in (
   'Film d’azione dal 1980 al 1999 ma niente commedie',
   'Film d’azione dal 1980 al 1999. Voglio una commedia.',
   'Film di un genere sconosciuto dal 1980 al 1999',
   'Dimmi quali film d’azione sono usciti dal 1980 al 1999',
  ):
   with self.subTest(message=message):
    self.assertIsNone(chat_filter_operation(message,previous,prefs,genres=['Action','Comedy']))
  op=chat_filter_operation('Tra il 1980 e il 1999',previous,prefs)
  self.assertEqual(op.intent.genres,['Comedy'])
 def test_open_period_replaces_old_upper_bound_and_ambiguous_conflict_asks_first(self):
  previous=DiscoveryIntent(genres=['Comedy'],min_year=1980,max_year=1999,max_minutes=100).model_dump(mode='json')
  prefs=DurablePreferences(max_year=1999)
  unresolved=chat_filter_operation('Film dal 2005',previous,prefs)
  self.assertEqual(unresolved.operation,'clarify')
  self.assertIsNone(unresolved.intent)
  op=chat_filter_operation('Cambia genere, voglio un film d’azione dal 2005 in poi.',previous,prefs,genres=['Action','Comedy'])
  self.assertEqual((op.intent.min_year,op.intent.max_year,op.intent.genres,op.intent.max_minutes),(2005,None,['Action'],100))
  self.assertIsNone(effective_intent(op.intent,prefs).max_year)
  answer=chat_filter_operation('Sì, dal 2005 in poi',previous,prefs)
  self.assertEqual((answer.intent.min_year,answer.intent.max_year),(2005,None))

@unittest.skipUnless(os.getenv('GAAS_TEST_POSTGRES')=='1','Guarded DB only')
class FilterDatabase(unittest.IsolatedAsyncioTestCase):
 async def asyncSetUp(self):
  self.fixture=CompatibilitySessionTests();await self.fixture.asyncSetUp();self.db=self.fixture.db
 async def asyncTearDown(self):await self.fixture.asyncTearDown()
 async def test_chat_filters_preserve_criteria_even_with_default_independent_focus(self):
  from app.discovery import store
  from app.api.routes.discovery import _chat_impl
  from app.discovery.contracts import ChatRequest
  from uuid import uuid4
  f=self.fixture;previous=await store.state(self.db,f.user)
  state=await store.update(self.db,f.user,previous,DiscoveryIntent(genres=['Drama'],min_year=1990,max_year=2020,max_minutes=100,languages=['it']).model_dump(mode='json'),[]);await self.db.commit()
  result=await _chat_impl(ChatRequest(version=state['version'],request_id=uuid4(),focus='independent',message='Voto minimo 7,5'),f.user,self.db)
  intent=result['state']['intent'];self.assertEqual(intent['genres'],['Drama']);self.assertEqual(intent['max_minutes'],100);self.assertEqual(intent['min_year'],1990);self.assertEqual(intent['max_year'],2020);self.assertEqual(intent['min_public_rating'],7.5)
 async def test_chat_genre_and_period_constrain_feed_and_match_candidates(self):
  from uuid import UUID,uuid4
  from app.api.routes.discovery import _chat_impl
  from app.discovery import guided,store
  from app.discovery.catalog import _vocabulary
  from app.discovery.contracts import ChatRequest
  f=self.fixture;action,in_period,outside,comedy=uuid4(),f.cards[0],f.cards[1],f.cards[10]
  await self.db.execute(text("INSERT INTO genres(id,name) VALUES(:id,'Action')"),{'id':action})
  await self.db.execute(text('INSERT INTO content_genres(content_id,genre_id) VALUES(:first,:genre),(:second,:genre)'),{'first':in_period,'second':outside,'genre':action})
  await self.db.execute(text("UPDATE content SET release_date='1990-01-01' WHERE id IN (:first,:second)"),{'first':in_period,'second':comedy})
  await self.db.commit()
  _vocabulary.pop(self.db.bind,None);self.db.info.pop('gaas_vocabulary',None)
  previous=await store.state(self.db,f.user)
  with patch('app.api.routes.discovery.converse',side_effect=AssertionError('Explicit search should not use the model')):
   result=await _chat_impl(ChatRequest(version=previous['version'],request_id=uuid4(),focus='independent',
    message='Anzi ho cambiato idea, fammi vedere solo card di film d’azione dal 1980 al 1999. Stasera voglio azione.'),f.user,self.db,include_feed=True)
  self.assertEqual(result['state']['intent']['genres'],['Action'])
  self.assertEqual([item['id'] for item in result['page']['items']],[str(in_period)])
  session=await guided.read(self.db,f.user,UUID(result['guided_session']['id']))
  self.assertEqual(list(session['candidate_ids']),[in_period])
 async def test_history_outside_year_and_vote_supports_only_eligible_match(self):
  from app.discovery import guided,store
  from app.discovery.decisions import save_decision
  from uuid import uuid4,UUID
  f=self.fixture
  await self.db.execute(text('UPDATE content SET average_rating=8,rating_count=100'))
  await self.db.execute(text("UPDATE content SET release_date='1980-01-01',average_rating=2 WHERE id=ANY(:ids)"),{'ids':f.cards[:2]});await self.db.commit()
  for c in f.cards[:2]:await save_decision(self.db,f.user,c,'watched_liked',uuid4())
  previous=await store.state(self.db,f.user)
  state=await store.update(self.db,f.user,previous,DiscoveryIntent(min_year=1990,max_year=2010,min_public_rating=7.5).model_dump(mode='json'),[]);await self.db.commit()
  result=await guided.start(self.db,f.user,state['feed_revision']);self.assertTrue(result['presentable'])
  for card in result['final_items']:
   self.assertGreaterEqual(card['audience_rating'],7.5);self.assertGreaterEqual(card['release_year'],1990)
  choice=UUID(result['final_items'][0]['id'])
  await self.db.execute(text('UPDATE content SET average_rating=NULL WHERE id=:id'),{'id':choice});await self.db.commit()
  fresh=await guided.public(self.db,await guided.read(self.db,f.user,UUID(result['id'])))
  self.assertNotIn(str(choice),[c['id'] for c in fresh['final_items']])
 async def test_preferences_persist_onboarding_and_reset_inherits_without_migration(self):
  from app.api.routes.onboarding import save_onboarding
  from app.schemas import OnboardingIn
  from app.models.entities import Profile
  from app.discovery import store
  f=self.fixture;user=await self.db.get(Profile,f.user)
  await save_onboarding(OnboardingIn(category_weights={'movie':1},platform_ids=[],min_year=1990,max_year=2020,min_public_rating=7),user,self.db)
  prefs=await store.preferences(self.db,f.user)
  self.assertEqual((prefs.min_year,prefs.max_year,prefs.min_public_rating),(1990,2020,7))
  previous=await store.state(self.db,f.user);state=await store.update(self.db,f.user,previous,DiscoveryIntent().model_dump(mode='json'),[])
  self.assertEqual(state['intent']['min_public_rating'],7)
  state=await store.update(self.db,f.user,state,DiscoveryIntent(catalog_filter_overrides=['min_year','max_year','min_public_rating']).model_dump(mode='json'),[])
  self.assertIsNone(state['intent']['min_public_rating'])
