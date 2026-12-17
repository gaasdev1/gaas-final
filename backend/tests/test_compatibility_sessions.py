"""Current transaction/receipts/choice under the new index. Guarded disposable DB only."""
import os,unittest
from unittest.mock import patch
from app.discovery import adaptive,guided,store
from test_candidate_sessions import CandidateSessionTests
from app.discovery.decisions import save_decision
from uuid import uuid4
from sqlalchemy import text

@unittest.skipUnless(os.getenv('GAAS_TEST_POSTGRES')=='1','Guarded isolated DB required')
class CompatibilitySessionTests(CandidateSessionTests):
 async def test_tonight_without_tastes_reaches_match_only_with_current_receipts(self):
  from uuid import UUID
  from app.api.routes.discovery import _chat_impl,reset
  from app.discovery.contracts import ChatRequest,DiscoveryIntent,SearchReset
  from app.models.entities import Profile

  for key in self.cards[:2]:
   await save_decision(self.db,self.user,key,'interested',uuid4())
  user=await self.db.get(Profile,self.user)
  previous=await store.state(self.db,self.user)
  fresh=await reset(SearchReset(version=previous['version'],start_with_criteria=True,
    intent=DiscoveryIntent(personalization='explore')),user,self.db)
  session=await guided.start(self.db,self.user,fresh['feed_revision'])
  self.assertEqual(session['status'],'ACTIVE')
  self.assertEqual(session['decision_count'],0)
  self.assertFalse(session['readiness']['historical_bootstrap'])

  with patch('app.api.routes.discovery.converse',side_effect=AssertionError('The explicit duration needs no model')):
   refined=await _chat_impl(ChatRequest(version=fresh['version'],message='massimo 100 minuti',request_id=uuid4()),self.user,self.db,include_feed=True)
  self.assertEqual(refined['state']['intent']['personalization'],'current_search')
  self.assertFalse(refined['guided_session']['presentable'])
  session_id=UUID(refined['guided_session']['id'])
  confirmed=self.cards[2:4]
  for key in confirmed:
   result=await save_decision(self.db,self.user,key,'interested',uuid4(),0,session_id)
  progress=result['guided_session']['readiness']
  self.assertFalse(result['guided_session']['presentable'])
  self.assertEqual(progress['missing_reasons'],['unstable_result'])
  # A new interest in the current leader can change the shortlist under the
  # existing stability rule. Pick an equally relevant title with a different ID.
  next_key=next(key for key in self.cards[4:10] if str(key)!=progress['top_ids'][0])
  result=await save_decision(self.db,self.user,next_key,'interested',uuid4(),0,session_id)
  confirmed=[*confirmed,next_key]
  self.assertTrue(result['guided_session']['presentable'])
  chosen=UUID(result['guided_session']['final_items'][0]['id'])
  async with self.sessions() as reader:
   view=await guided.public(reader,await guided.read(reader,self.user,session_id))
   self.assertTrue(view['presentable'])
   support=view['final_items'][0]['affinity']['support']
   self.assertEqual(support['historical_positive_titles'],0)
   self.assertEqual({entry['content_id'] for entry in support['positive_anchors']},set(map(str,confirmed)))
  await guided.finish(self.db,self.user,session_id,chosen)
  async with self.sessions() as reader:
   view=await guided.public(reader,await guided.read(reader,self.user,session_id))
   self.assertEqual(view['chosen_content_id'],str(chosen))
   self.assertEqual(await reader.scalar(text('SELECT count(*) FROM swipes WHERE user_id=:u'),{'u':self.user}),5)

 async def test_fresh_profile_tonight_clarification_choice_and_empty_direction(self):
  from uuid import UUID
  from app.api.routes.discovery import _chat_impl
  from app.api.routes.onboarding import save_onboarding
  from app.discovery.contracts import ChatRequest
  from app.models.entities import Profile
  from app.schemas import OnboardingIn
  user=Profile(id=uuid4(),username='TEST_FIRST_EVENING',onboarding_completed=False)
  self.db.add(user);await self.db.commit()
  for table in ('swipes','discovery_sessions','decision_receipts','watchlist','user_preferences'):
   self.assertEqual(await self.db.scalar(text(f'SELECT count(*) FROM {table} WHERE user_id=:u'),{'u':user.id}),0)
  async def ask(message,previous):
   payload=ChatRequest(version=previous['version'],request_id=uuid4(),message=message)
   with patch('app.api.routes.discovery.converse',side_effect=AssertionError('The exact request needs no model')):
    return await _chat_impl(payload,user.id,self.db,include_feed=True)
  await save_onboarding(OnboardingIn(skip_preferences=True),user,self.db)
  initial=await store.state(self.db,user.id)
  self.assertFalse(initial['conversation'])
  first=await ask('Cerco dramma sotto 120 minuti',initial)
  self.assertTrue(first['feed_updated'])
  session=first['guided_session']
  self.assertFalse(session['presentable'])
  self.assertEqual(session['decision_count'],0)
  self.assertTrue(first['page']['items'])
  clarified=await ask('massimo 100 minuti',first['state'])
  self.assertEqual(clarified['state']['intent'],{**first['state']['intent'],'max_minutes':100})
  items=clarified['page']['items']
  self.assertGreaterEqual(len(items),4)
  self.assertTrue(all('Drama' in card['genres'] and card['runtime_minutes']<=100 for card in items))
  sid=UUID(clarified['guided_session']['id'])
  for item in items[:3]:
   confirmed=await save_decision(self.db,user.id,UUID(item['id']),'interested',uuid4(),0,sid)
  result=confirmed['guided_session']
  self.assertTrue(result['presentable'])
  winner=result['final_items'][0]
  self.assertTrue(winner['affinity']['support']['supported'])
  chosen=await guided.finish(self.db,user.id,sid,UUID(winner['id']))
  self.assertEqual(chosen['status'],'CHOSEN')
  async with self.sessions() as clean:
   reloaded=await guided.public(clean,await guided.read(clean,user.id,sid))
   self.assertEqual(reloaded['chosen_content_id'],winner['id'])
   self.assertEqual((await store.state(clean,user.id))['intent'],clarified['state']['intent'])
   self.assertEqual(await clean.scalar(text('SELECT count(*) FROM user_preferences WHERE user_id=:u'),{'u':user.id}),0)
  changed=await ask('Cambia genere, voglio una commedia',clarified['state'])
  self.assertTrue(changed['feed_updated'])
  self.assertEqual(changed['state']['intent']['genres'],['Comedy'])
  self.assertEqual(changed['state']['intent']['max_minutes'],100)
  self.assertEqual(changed['page']['items'],[])
  self.assertFalse(changed['guided_session']['presentable'])

 async def test_tonight_platform_filter_requires_matching_fresh_regional_offer_in_feed_and_session(self):
  from app.api.routes.discovery import reset
  from app.discovery.contracts import DiscoveryIntent,SearchReset
  from app.models.entities import Profile
  from app.discovery.feed_page import page
  from app.discovery.catalog import _vocabulary
  from app.config.settings import get_settings
  provider=uuid4()
  region=get_settings().discovery_region
  foreign='US' if region!='US' else 'IT'
  await self.db.execute(text("INSERT INTO providers(id,name) VALUES(:id,'TEST_ONLY_PLATFORM')"),{'id':provider})
  await self.db.execute(text("""INSERT INTO content_providers(content_id,provider_id,region_code,availability_type,checked_at,data_source)
      VALUES(:content,:platform,:region,:mode,now()-make_interval(days=>:age),'tmdb/justwatch')"""),
     [{'content':self.cards[i],'platform':provider,'region':where,'mode':mode,'age':age}
      for i,where,mode,age in [(0,region,'flatrate',0),(1,foreign,'flatrate',0),
      (2,region,'rent',0),(3,region,'flatrate',get_settings().discovery_availability_max_days+1)]])
  await self.db.commit()
  self.db.info.pop('gaas_vocabulary',None)
  _vocabulary.pop(self.db.bind,None)
  user=await self.db.get(Profile,self.user)
  fresh=await reset(SearchReset(version=self.state['version'],start_with_criteria=True,
    intent=DiscoveryIntent(platform_ids=[provider],availability_modes=['flatrate'])),user,self.db)
  self.assertTrue(fresh['intent']['platform_required'])
  paged=await page(self.db,self.user,fresh['feed_revision'])
  self.assertEqual([card['id'] for card in paged['items']],[str(self.cards[0])])
  session=await guided.start(self.db,self.user,fresh['feed_revision'])
  self.assertFalse(session['presentable'])
  row=await self.db.scalar(text('SELECT candidate_ids FROM discovery_sessions WHERE user_id=:u AND feed_revision=:rev'),{'u':self.user,'rev':fresh['feed_revision']})
  self.assertEqual(row,[self.cards[0]])
  await self.db.execute(text('UPDATE content_providers SET checked_at=now()-make_interval(days=>:age) WHERE content_id=:id'),
    {'id':self.cards[0],'age':get_settings().discovery_availability_max_days+1})
  await self.db.commit()
  expired=await page(self.db,self.user,fresh['feed_revision'])
  self.assertEqual(expired['items'],[])
  self.assertEqual(expired['empty_reason'],'availability_not_verified')

 async def test_choice_reuses_owned_validated_snapshot_and_commits_before_response(self):
  from sqlalchemy import event
  from uuid import UUID
  await self.reach_ready();view=await guided.public(self.db,await guided.read(self.db,self.user,self.sid));await self.db.commit()
  queries=[]
  def capture(conn,cursor,statement,parameters,context,many):queries.append(statement)
  event.listen(self.engine.sync_engine,'before_cursor_execute',capture)
  try:result=await guided.finish(self.db,self.user,self.sid,UUID(view['final_items'][0]['id']))
  finally:event.remove(self.engine.sync_engine,'before_cursor_execute',capture)
  self.assertLessEqual(len(queries),10)
  self.assertTrue(any('profiles' in q and 'FOR UPDATE' in q for q in queries))
  self.assertTrue(any('FOR UPDATE OF s' in q for q in queries))
  async with self.sessions() as other:
   stored=(await other.execute(text('SELECT status,chosen_content_id FROM discovery_sessions WHERE id=:id'),{'id':self.sid})).mappings().one()
  self.assertEqual(stored['status'],'CHOSEN');self.assertEqual(str(stored['chosen_content_id']),result['chosen_content_id'])
  self.assertEqual(result['final_items'][0]['affinity'],view['final_items'][0]['affinity'])

 async def test_choice_commit_failure_returns_no_confirmation_and_rolls_back_snapshot(self):
  from unittest.mock import AsyncMock
  from uuid import UUID
  await self.reach_ready();view=await guided.public(self.db,await guided.read(self.db,self.user,self.sid));await self.db.commit()
  with patch.object(self.db,'commit',AsyncMock(side_effect=RuntimeError('TEST ONLY lost commit'))):
   with self.assertRaises(RuntimeError):await guided.finish(self.db,self.user,self.sid,UUID(view['final_items'][0]['id']))
  await self.db.rollback()
  restored=await guided.public(self.db,await guided.read(self.db,self.user,self.sid,snapshot=True))
  self.assertEqual(restored['status'],'READY');self.assertIsNone(restored['chosen_content_id'])

 async def test_legacy_manual_choice_outside_visible_final_reloads_its_poster(self):
  from uuid import UUID
  await self.reach_ready()
  row=await guided.read(self.db,self.user,self.sid)
  outside=next(c for c in row['candidate_ids'] if c not in row['final_ids'] and c not in self.cards[:3] and c not in self.cards[10:15])
  # Previous dimension policy permits an explicit candidate outside its final3.
  with patch('app.discovery.guided.current_policy',return_value=adaptive.Policy()):
   self.db.info.clear()
   # Preserve a valid previous-policy READY envelope for the manual legacy path.
   legacy=await guided.select_final(self.db,row,advance_stability=True)
   legacy=await guided.select_final(self.db,legacy,advance_stability=True)
   await self.db.commit()
   result=await guided.finish(self.db,self.user,self.sid,outside)
  self.assertEqual(result['chosen_content_id'],str(outside))
  self.assertEqual(result['final_items'][0]['id'],str(outside))
  self.assertTrue(result['final_items'][0]['image_url'])

 async def asyncSetUp(self):
  await super().asyncSetUp();self.policy.stop();self.policy=patch('app.discovery.guided.current_policy',return_value=adaptive.Policy(mode='candidate-support-v2',compatibility_version='compatibility-v2'));self.policy.start()
 async def test_known_history_reaches_supported_result_without_eight_new_swipes_and_freezes_choice(self):
  for key in self.cards[:2]:await save_decision(self.db,self.user,key,'watched_liked',uuid4())
  state=await store.state(self.db,self.user);result=await guided.start(self.db,self.user,state['feed_revision'])
  self.assertEqual(result['decision_count'],0);self.assertEqual(result['status'],'READY');self.assertTrue(result['readiness']['historical_bootstrap']);self.assertEqual(result['readiness']['stable_updates'],0)
  proposal=result['final_items'][0];self.assertNotIn(proposal['id'],list(map(str,self.cards[:2])))
  score=proposal['affinity']['compatibility'];self.assertGreater(score['value'],50);self.assertEqual(score['version'],'compatibility-v2')
  from uuid import UUID
  chosen=await guided.finish(self.db,self.user,UUID(result['id']),UUID(proposal['id']))
  await self.db.execute(text("UPDATE user_preferences SET discovery_settings='{}'::jsonb WHERE user_id=:u"),{'u':self.user});await self.db.commit()
  restored=await guided.public(self.db,await guided.read(self.db,self.user,UUID(result['id'])))
  self.assertEqual(restored['status'],'CHOSEN');self.assertEqual(restored['final_items'][0]['affinity']['compatibility'],score)
 async def test_changed_judgment_invalidates_ready_and_weak_saves_do_not_replace_it(self):
  for key in self.cards[:2]:await save_decision(self.db,self.user,key,'watched_liked',uuid4())
  state=await store.state(self.db,self.user);result=await guided.start(self.db,self.user,state['feed_revision']);self.assertEqual(result['status'],'READY')
  await save_decision(self.db,self.user,self.cards[0],'watched_disliked',uuid4())
  from uuid import UUID
  restored=await guided.public(self.db,await guided.read(self.db,self.user,UUID(result['id'])))
  self.assertFalse(restored['presentable'])

 async def test_genre_change_chat_prefers_fresh_intent_and_reloads_confirmed_result(self):
  import json
  from uuid import UUID
  from app.api.routes.discovery import _chat_impl,intent as put_intent
  from app.discovery.catalog import _vocabulary
  from app.discovery.contracts import ChatRequest,DiscoveryIntent,IntentUpdate
  from app.models.entities import Profile
  historical=self.cards[:2]
  mixed=self.cards[2]
  winner,*fresh=sorted(self.cards[3:6])
  tagged={**{key:'old' for key in [*historical,mixed]},**{key:'new' for key in [winner,*fresh]}}
  action,old_tag,new_tag=uuid4(),uuid4(),uuid4()
  await self.db.execute(text("INSERT INTO genres(id,name) VALUES(:id,'Action')"),{'id':action})
  await self.db.execute(text("INSERT INTO tags(id,name) VALUES(:old,'ballroom'),(:new,'armored truck')"),{'old':old_tag,'new':new_tag})
  await self.db.execute(text('INSERT INTO content_genres(content_id,genre_id) SELECT id,:genre FROM content WHERE id=ANY(:ids)'),{'genre':action,'ids':list(tagged)})
  await self.db.execute(text('INSERT INTO content_tags(content_id,tag_id) VALUES (:id,:tag)'),
                        [{'id':key,'tag':old_tag if kind=='old' else new_tag} for key,kind in tagged.items()])
  await self.db.execute(text("UPDATE content SET release_date='1990-01-01' WHERE id=ANY(:ids)"),{'ids':[mixed,winner,*fresh]})
  await self.db.commit()
  _vocabulary.pop(self.db.bind,None);self.db.info.pop('gaas_vocabulary',None)
  for key in historical:await save_decision(self.db,self.user,key,'watched_liked',uuid4())
  previous=await store.state(self.db,self.user)
  before=DiscoveryIntent(genres=['Comedy'],min_year=1980,max_year=1999,max_minutes=100,languages=['it'])
  previous=await store.update(self.db,self.user,previous,before.model_dump(mode='json'),[]);await self.db.commit()
  payload=ChatRequest(version=previous['version'],request_id=uuid4(),message='Cambia genere, voglio un film d’azione')
  with patch('app.api.routes.discovery.converse',side_effect=AssertionError('Explicit genre change should not require the model')):
   result=await _chat_impl(payload,self.user,self.db,include_feed=True)
  self.assertEqual(result['state']['intent'],{**before.model_dump(mode='json'),'genres':['Action']})
  self.assertTrue(store.prioritizes_current_search(result['state']))
  session=result['guided_session'];session_id=UUID(session['id'])
  self.assertTrue(session['presentable']);self.assertEqual(session['final_items'][0]['id'],str(mixed))
  self.assertEqual(session['decision_count'],0)
  self.assertTrue(all('Action' in c['genres'] and 1980<=c['release_year']<=1999 for c in result['page']['items']))
  first=await save_decision(self.db,self.user,fresh[0],'interested',uuid4(),0,session_id)
  self.assertFalse(first['guided_session']['presentable'])
  request_id=uuid4()
  saved=await save_decision(self.db,self.user,fresh[1],'interested',request_id,0,session_id)
  self.assertTrue(saved['guided_session']['presentable'])
  self.assertEqual(saved['guided_session']['final_items'][0]['id'],str(winner))
  latest=await save_decision(self.db,self.user,fresh[1],'interested',request_id,0,session_id)
  self.assertTrue(latest['duplicate'])
  async with self.sessions() as clean:
   reloaded=await guided.public(clean,await guided.read(clean,self.user,session_id))
   self.assertEqual(reloaded['readiness']['stable_updates'],saved['guided_session']['readiness']['stable_updates'])
   self.assertEqual(reloaded['final_items'][0]['id'],str(winner))
  from sqlalchemy import event
  query_counts=[]
  for focus in [False,True]:
   async with self.sessions() as read_db:
    row=await guided.read(read_db,self.user,session_id)
    row['result_kind']=json.dumps({**guided.metadata(row),'prioritize_current_search':focus})
    statements=[]
    def capture(*args):statements.append(args[2])
    event.listen(self.engine.sync_engine,'before_cursor_execute',capture)
    try:await guided.ranked_candidates(read_db,row)
    finally:event.remove(self.engine.sync_engine,'before_cursor_execute',capture)
    query_counts.append(len(statements))
  self.assertGreater(query_counts[0],0);self.assertEqual(query_counts[0],query_counts[1])
  payload=ChatRequest(version=result['state']['version'],request_id=uuid4(),message='sotto 96 minuti')
  with patch('app.api.routes.discovery.converse',side_effect=AssertionError('Explicit duration should not require the model')):
   narrowed=await _chat_impl(payload,self.user,self.db,include_feed=True)
  self.assertTrue(store.prioritizes_current_search(narrowed['state']))
  self.assertEqual(narrowed['guided_session']['decision_count'],2)
  self.assertEqual(narrowed['guided_session']['final_items'][0]['id'],str(winner))
  narrowed_id=UUID(narrowed['guided_session']['id'])
  chosen=await guided.finish(self.db,self.user,narrowed_id,winner)
  self.assertEqual(chosen['status'],'CHOSEN')
  async with self.sessions() as clean:
   reloaded=await guided.public(clean,await guided.read(clean,self.user,narrowed_id))
   self.assertEqual(reloaded['chosen_content_id'],str(winner))
  profile=await self.db.get(Profile,self.user)
  payload=IntentUpdate(version=narrowed['state']['version'],intent=before)
  filtered=await put_intent(payload,profile,self.db)
  self.assertFalse(store.prioritizes_current_search(filtered))

 async def test_refinement_inherits_confirmed_evidence_without_stability_or_new_receipts(self):
  from app.discovery.contracts import DiscoveryIntent
  from uuid import UUID
  await self.reach_ready();state=await store.state(self.db,self.user)
  state=await store.update(self.db,self.user,state,DiscoveryIntent(max_year=2020).model_dump(mode='json'),[]);await self.db.commit()
  new=await guided.start(self.db,self.user,state['feed_revision'])
  self.assertEqual(new['decision_count'],8);self.assertEqual(new['readiness']['stable_updates'],0)
  self.assertTrue(new['presentable']);self.assertTrue(new['readiness']['historical_bootstrap'])
  self.assertEqual(await self.db.scalar(text('SELECT count(*) FROM decision_receipts WHERE session_id=:s'),{'s':UUID(new['id'])}),0)
 async def test_actual_chat_duration_answer_refines_and_inherits_without_model_or_fake_stability(self):
  from app.api.routes.discovery import _chat_impl
  from app.discovery.contracts import ChatRequest
  from unittest.mock import AsyncMock
  await self.reach_ready();before=await store.state(self.db,self.user)
  payload=ChatRequest(request_id=uuid4(),version=before['version'],focus='auto',message='Per questa ricerca ho al massimo 180 minuti. Mantieni gli altri criteri e non modificare i miei gusti permanenti.')
  with patch('app.api.routes.discovery.converse',AsyncMock(side_effect=AssertionError('No model needed'))):result=await _chat_impl(payload,self.user,self.db)
  self.assertEqual(result['state']['intent'],{**before['intent'],'max_minutes':180})
  updated=await guided.start(self.db,self.user,result['state']['feed_revision'])
  self.assertEqual(updated['decision_count'],8);self.assertEqual(updated['readiness']['stable_updates'],0)
  self.assertTrue(updated['presentable']);self.assertTrue(updated['readiness']['historical_bootstrap'])
  self.assertEqual(await self.db.scalar(text('SELECT count(*) FROM decision_receipts WHERE user_id=:u'),{'u':self.user}),8)

 async def test_a_consumed_canonical_duplicate_is_never_proposed_as_a_new_title(self):
  from app.discovery import guided
  from uuid import UUID
  await self.db.execute(text('UPDATE content SET title=(SELECT title FROM content WHERE id=:original),release_date=(SELECT release_date FROM content WHERE id=:original) WHERE id=:copy'),{'original':self.cards[0],'copy':self.cards[3]});await self.db.commit()
  for key in self.cards[:2]:await save_decision(self.db,self.user,key,'watched_liked',uuid4())
  state=await store.state(self.db,self.user);result=await guided.start(self.db,self.user,state['feed_revision'])
  self.assertNotIn(str(self.cards[3]),[c['id'] for c in result['final_items']])
 async def test_bookmark_changes_affinity_without_duplicate_effect_or_fake_strong_evidence(self):
  from app.api.routes.favorites import add_favorite
  from app.models.entities import Profile
  user=Profile(id=self.user)
  await add_favorite(self.cards[0],user,self.db);await add_favorite(self.cards[1],user,self.db)
  state=await store.state(self.db,self.user);result=await guided.start(self.db,self.user,state['feed_revision'])
  self.assertFalse(result['presentable'])
  repeated=await add_favorite(self.cards[0],user,self.db);self.assertFalse(repeated['created'])
  self.assertEqual(await self.db.scalar(text('SELECT count(*) FROM swipes WHERE user_id=:u'),{'u':self.user}),0)
