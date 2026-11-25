from app.discovery import store
import os,unittest,json
from uuid import uuid4
from sqlalchemy import text
from app.discovery.signals import profile_summary,derived_weights
from app.discovery.decisions import save_decision
from app.api.routes.discovery import save_preferences
from app.discovery.contracts import DurablePreferences
import test_global_discovery as base
@unittest.skipUnless(os.getenv('GAAS_TEST_POSTGRES')=='1','Requires isolated PostgreSQL')
class ProfileLearningTests(unittest.IsolatedAsyncioTestCase):
 asyncSetUp=base.GlobalDiscoveryTests.asyncSetUp
 asyncTearDown=base.GlobalDiscoveryTests.asyncTearDown
 async def test_declared_summary_is_current_not_a_copy_into_legacy_weights(self):
  before=await self.db.scalar(text('SELECT genre_weights FROM user_preferences WHERE user_id=:u'),{'u':self.user.id})
  await save_preferences(DurablePreferences(favorite_genres=['Thriller'],avoid_genres=['Documentario'],blocked_genres=['Horror']),self.user,self.db,None)
  summary=await profile_summary(self.db,self.user.id)
  self.assertEqual(summary['declared_preferences']['favorite_genres'],['Thriller']);self.assertEqual(summary['declared_preferences']['blocked_genres'],['Horror'])
  self.assertNotIn('Documentario',summary['preferred_genres']);self.assertNotIn('Horror',summary['preferred_genres'])
  self.assertEqual(summary['derived_taste']['genre_weights'],{})
  self.assertEqual(await self.db.scalar(text('SELECT genre_weights FROM user_preferences WHERE user_id=:u'),{'u':self.user.id}),before)
 async def test_rating_replacement_and_identical_repeat_are_the_same_profile_ranking_source(self):
  from app.discovery import store
  await save_decision(self.db,self.user.id,self.thriller,'watched_liked',uuid4(),0)
  first=await profile_summary(self.db,self.user.id);self.assertEqual(first['derived_taste']['genre_weights'],{'thriller':3.0})
  self.assertEqual(await derived_weights(self.db,self.user.id),first['derived_taste']['genre_weights'])
  request=uuid4();await save_decision(self.db,self.user.id,self.thriller,'watched_disliked',request,1)
  repeated=await save_decision(self.db,self.user.id,self.thriller,'watched_disliked',request,1)
  self.assertTrue(repeated['duplicate']);self.assertEqual(repeated['decision_version'],2)
  summary=await profile_summary(self.db,self.user.id);self.assertEqual(summary['derived_taste']['genre_weights'],{'thriller':-4.0})
  self.assertEqual(summary['activity']['watched_liked'],0);self.assertEqual(summary['activity']['watched_disliked'],1)
  self.assertNotIn('Thriller',summary['preferred_genres']);self.assertEqual(await store.preferences(self.db,self.user.id),self.prefs)
 async def test_long_view_interest_deferral_and_super_do_not_become_consumed_taste(self):
  from app.api.routes.interactions import record_interaction
  from app.schemas import InteractionIn
  await record_interaction(InteractionIn(content_id=self.thriller,interaction_type='LONG_VIEW'),self.user,self.db)
  self.assertEqual(await self.db.scalar(text('SELECT count(*) FROM swipes')),0)
  await save_decision(self.db,self.user.id,self.thriller,'interested',uuid4(),0)
  await save_decision(self.db,self.user.id,self.horror,'not_now',uuid4(),0)
  await save_decision(self.db,self.user.id,self.docs[0],'superlike',uuid4(),0)
  summary=await profile_summary(self.db,self.user.id)
  self.assertEqual(summary['derived_taste']['genre_weights'],{});self.assertEqual(summary['activity']['interested'],1)
  self.assertEqual(summary['activity']['not_now_active'],1);self.assertEqual(summary['vault']['saved'],1);self.assertEqual(summary['vault']['remaining_super_likes'],1)
 async def test_profile_aggregation_has_no_cross_account_data(self):
  from app.models.entities import Profile
  other=uuid4();self.db.add(Profile(id=other,username='TEST_ONLY_OTHER'));await self.db.commit()
  await save_decision(self.db,self.user.id,self.thriller,'watched_disliked',uuid4(),0)
  summary=await profile_summary(self.db,other)
  self.assertEqual(summary['activity']['watched_disliked'],0);self.assertEqual(summary['derived_taste']['genre_weights'],{});self.assertEqual(summary['decisions'],[])
 async def test_temporary_mood_is_not_a_declared_or_derived_trait(self):
  from app.discovery import store
  state=await store.state(self.db,self.user.id)
  intent=dict(state['intent'],moods=['teso'],personalization='explore')
  await store.update(self.db,self.user.id,state,intent,state['conversation']);await self.db.commit()
  summary=await profile_summary(self.db,self.user.id)
  self.assertEqual(summary['search']['intent']['moods'],['teso']);self.assertNotIn('teso',str(summary['declared_preferences']))
  self.assertEqual(summary['derived_taste']['genre_weights'],{})

 async def test_existing_alias_conflict_is_visible_and_not_used_as_a_positive_preference(self):
  prefs=DurablePreferences(favorite_genres=['Documentario','Fantascienza'],avoid_genres=['Science Fiction'])
  await self.db.execute(text('UPDATE user_preferences SET discovery_settings=CAST(:prefs AS jsonb) WHERE user_id=:u'),{'prefs':json.dumps(prefs.model_dump(mode='json')),'u':self.user.id});await self.db.commit()
  summary=await profile_summary(self.db,self.user.id)
  self.assertIn('Fantascienza',summary['declared_conflicts']);self.assertNotIn('Fantascienza',summary['effective_preferences']['favorite_genres'])
  self.assertIn('Fantascienza',summary['declared_preferences']['favorite_genres'])
 async def test_learned_aliases_count_one_current_judgment_per_genre(self):
  from app.models.entities import Genre,ContentGenre
  alias=uuid4();self.db.add(Genre(id=alias,name='Dramma'));await self.db.flush();self.db.add(ContentGenre(content_id=self.dark,genre_id=alias));await self.db.commit()
  await save_decision(self.db,self.user.id,self.dark,'watched_liked',uuid4(),0)
  self.assertEqual(await derived_weights(self.db,self.user.id),{'drama':3.0})
 async def test_current_judgment_changes_order_of_future_equivalent_candidates(self):
  from types import SimpleNamespace
  from app.discovery.ranking import order_candidates
  from app.discovery.contracts import DiscoveryIntent
  def entry(name,genre):
   key=str(uuid4());content=SimpleNamespace(content_type='movie',genres=[genre],tags=[],moods=[],popularity=0,rating=0,description='',title=name)
   return content,{'id':key,'title':name,'genres':[genre],'popularity':0}
  thriller=entry('TEST ONLY Future A','Thriller');documentary=entry('TEST ONLY Future B','Documentario')
  profile=SimpleNamespace(genre_weights={},preferred_types=[])
  await save_decision(self.db,self.user.id,self.thriller,'watched_liked',uuid4(),0)
  learned=await derived_weights(self.db,self.user.id)
  self.assertEqual(order_candidates([thriller,documentary],DiscoveryIntent(),profile,'TEST',learned=learned)[0],thriller[1]['id'])
  await save_decision(self.db,self.user.id,self.thriller,'watched_disliked',uuid4(),1)
  self.assertEqual(order_candidates([thriller,documentary],DiscoveryIntent(),profile,'TEST',learned=await derived_weights(self.db,self.user.id))[0],documentary[1]['id'])

 async def test_stale_editor_cannot_overwrite_a_concurrent_preference_change(self):
  from fastapi import HTTPException
  before=(await profile_summary(self.db,self.user.id))['preferences_revision']
  await save_preferences(DurablePreferences(favorite_genres=['Thriller']),self.user,self.db,None)
  with self.assertRaises(HTTPException) as error:await save_preferences(DurablePreferences(favorite_genres=['Horror']),self.user,self.db,None,before)
  self.assertEqual(error.exception.detail['code'],'stale_preferences')
  self.assertEqual((await profile_summary(self.db,self.user.id))['declared_preferences']['favorite_genres'],['Thriller'])
 async def test_optional_profile_bootstrap_keeps_verified_identity_and_one_current_snapshot(self):
  from app.api.routes.profile import profile
  response=await profile(self.user,self.db,True)
  self.assertEqual(response['id'],self.user.id);self.assertEqual(response['discovery_bootstrap']['state']['feed_revision'],self.state['feed_revision'])
  self.assertTrue(response['discovery_bootstrap']['page']['items'])

 async def test_identity_full_positive_history_replacement_and_owner(self):
  from app.discovery.personality import read_identities
  for content in self.docs[:5]:await save_decision(self.db,self.user.id,content,'watched_liked',uuid4(),0)
  value=(await profile_summary(self.db,self.user.id))['taste_identities']
  self.assertEqual(len(value),1);self.assertEqual(value[0]['count'],5)
  self.assertEqual(set(value[0]['content_ids']),set(map(str,self.docs[:5])))
  self.assertEqual(await read_identities(self.db,uuid4()),[])
  await save_decision(self.db,self.user.id,self.docs[0],'watched_disliked',uuid4(),1)
  self.assertEqual((await profile_summary(self.db,self.user.id))['taste_identities'],[])
 async def test_avatar_commits_to_existing_column_and_reads_back(self):
  from app.api.routes.profile import change_avatar,AvatarChoice
  result=await change_avatar(AvatarChoice(avatar_id='dragon'),self.user,self.db)
  self.assertTrue(result['ok'])
  async with self.sessions() as read:
   self.assertEqual(await read.scalar(text('SELECT avatar_url FROM profiles WHERE id=:u'),{'u':self.user.id}),'gaas-avatar:dragon')

 async def test_historical_unknown_and_alias_conflict_survive_an_unchanged_save(self):
  from app.discovery.signals import preference_revision
  current=DurablePreferences(favorite_genres=['Comedy','Genere storico sconosciuto'],avoid_genres=['Commedia'])
  await self.db.execute(text('UPDATE user_preferences SET discovery_settings=CAST(:p AS jsonb) WHERE user_id=:u'),{'p':json.dumps(current.model_dump(mode='json')),'u':self.user.id});await self.db.commit();self.db.info.pop('gaas_preferences',None)
  before=await store.state(self.db,self.user.id)
  result=await save_preferences(current.model_copy(deep=True),self.user,self.db,x_preferences_version=preference_revision(current))
  self.assertEqual(result['preferences'],current);self.assertEqual(result['state']['version'],before['version'])
  saved=await self.db.scalar(text('SELECT discovery_settings FROM user_preferences WHERE user_id=:u'),{'u':self.user.id})
  self.assertIn('Genere storico sconosciuto',saved['favorite_genres']);self.assertEqual(saved['avoid_genres'],['Commedia'])
 async def test_new_alias_conflict_and_new_unknown_are_rejected(self):
  from fastapi import HTTPException
  for payload in [DurablePreferences(favorite_genres=['Documentary'],avoid_genres=['Documentario']),DurablePreferences(favorite_genres=['Nuovo genere inventato'])]:
   with self.assertRaises(HTTPException) as error:await save_preferences(payload,self.user,self.db)
   self.assertEqual(error.exception.status_code,422);await self.db.rollback();await self.db.refresh(self.user)

class HistoricalProfileRules(unittest.TestCase):
 def test_legacy_fallback_keeps_only_active_categories_and_recognized_genres(self):
  from app.discovery.signals import declared_from_row
  row={'genre_weights':{'documentario':.7,'horror':-.8,'teso':.7},'preferred_types':['book','series','movie','anime']}
  result=declared_from_row(row,{'genres':['Documentario','Horror']})
  self.assertEqual(result.categories,['tv','movie']);self.assertEqual(result.favorite_genres,['Documentario']);self.assertEqual(result.avoid_genres,['Horror'])
  self.assertEqual(row['preferred_types'],['book','series','movie','anime']);self.assertIn('teso',row['genre_weights'])
