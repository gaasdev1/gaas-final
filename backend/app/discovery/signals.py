"""Authoritative declared preferences and CURRENT consumed-content judgments.
Interests, observations and temporary moods are deliberately not learned ratings.
"""
from sqlalchemy import text
from fastapi import HTTPException
from app.discovery.contracts import DurablePreferences
from app.discovery.genres import matching_name
from app.config.beta import canonical_category
import json
from app.discovery.genres import GROUPS,genre_keys,LOOKUP,genre_id
GENRE_ALIASES=json.dumps({name:sorted(genre_keys(name)) for name in LOOKUP})
DERIVED_SQL="""SELECT name,avg(value)::float8 weight,count(*) judgments FROM (
 SELECT DISTINCT s.content_id,CASE WHEN s.decision_kind='watched_liked' THEN 3.0 ELSE -4.0 END value,alias.name
 FROM swipes s JOIN content c ON c.id=s.content_id JOIN content_genres cg ON cg.content_id=c.id JOIN genres g ON g.id=cg.genre_id
 CROSS JOIN LATERAL jsonb_array_elements_text(COALESCE(CAST(:genre_aliases AS jsonb)->lower(g.name),jsonb_build_array(lower(g.name)))) alias(name)
 WHERE s.user_id=:user AND s.decision_kind IN ('watched_liked','watched_disliked') AND c.type IN ('movie','tv','series')
 ) current_judgments GROUP BY name"""
def preference_revision(prefs):
 import hashlib
 return hashlib.sha256(json.dumps(prefs.model_dump(mode='json'),sort_keys=True,separators=(',',':')).encode()).hexdigest()

def effective_declared(prefs):
 forbidden=set().union(*(genre_keys(g) for g in [*prefs.avoid_genres,*prefs.blocked_genres])) if prefs.avoid_genres or prefs.blocked_genres else set()
 conflicts=[g for g in prefs.favorite_genres if genre_keys(g)&forbidden]
 seen=set();favorites=[]
 for g in prefs.favorite_genres:
  keys=genre_keys(g)
  if not keys&forbidden and genre_id(g) not in seen:favorites.append(g);seen.add(genre_id(g))
 return prefs.model_copy(update={'favorite_genres':favorites}),conflicts

def declared_weights(prefs,vocab):
 effective,_=effective_declared(prefs)
 liked=set().union(*(genre_keys(g) for g in effective.favorite_genres)) if effective.favorite_genres else set()
 avoided=set().union(*(genre_keys(g) for g in effective.avoid_genres)) if effective.avoid_genres else set()
 return {g.casefold():(-.8 if genre_keys(g)&avoided else .7) for g in vocab if genre_keys(g)&(liked|avoided)}

def declared_from_row(row,vocab):
 if not row:return DurablePreferences()
 if row.get('discovery_settings'):return DurablePreferences.model_validate(row['discovery_settings'])
 combined={}
 for name,value in (row.get('genre_weights') or {}).items():
  known=matching_name(name,vocab['genres'])
  if known and isinstance(value,(int,float)):combined[known]=combined.get(known,0)+value
 categories=list(dict.fromkeys(canonical_category(t) for t in row.get('preferred_types') or [] if canonical_category(t) in ('movie','tv')))
 return DurablePreferences(favorite_genres=[g for g,w in combined.items() if w>0][:20],avoid_genres=[g for g,w in combined.items() if w<0][:20],categories=categories or ['movie','tv'])
async def derived_weights(db,user_id):
 cache=db.info.setdefault('gaas_derived',{});key=str(user_id)
 if key not in cache:cache[key]={r['name']:r['weight'] for r in (await db.execute(text(DERIVED_SQL),{'user':user_id,'genre_aliases':GENRE_ALIASES})).mappings()}
 return dict(cache[key])
async def profile_summary(db,user_id):
 from app.discovery.catalog import vocabulary
 from app.discovery.store import capabilities
 caps=await capabilities(db);ready=caps['ready'];vocab=await vocabulary(db) if ready else {'genres':[],'platforms':[]}
 if not ready:
  row=(await db.execute(text('SELECT pref.genre_weights,pref.preferred_types FROM profiles p LEFT JOIN user_preferences pref ON pref.user_id=p.id WHERE p.id=:user'),{'user':user_id})).mappings().first()
  if row is None:raise HTTPException(404,detail={'code':'profile_missing'})
  return {'contract_version':2,'ready':False,'legacy_preferences':dict(row) if row else {},'derived_taste':{'genre_weights':{}},'activity':{}}
 from app.discovery.consumption import consumed_sql
 receipt_date="(SELECT max(r.created_at) FROM decision_receipts r WHERE r.user_id=:user AND r.content_id=c.id AND r.decision_kind='consumption')" if caps['guided_ready'] else 'NULL::timestamptz'
 from app.discovery.personality import POSITIVE_SQL,identities
 sql="""WITH positive_titles AS ("""+POSITIVE_SQL+"""), learned AS ("""+DERIVED_SQL+"""), unrated AS (
 SELECT DISTINCT c.id content_id,c.title,COALESCE("""+receipt_date+""",(SELECT max(w.watched_at) FROM watchlist w WHERE w.user_id=:user AND w.content_id=c.id),c.created_at) created_at,COALESCE(s.decision_version,0) decision_version FROM ("""+consumed_sql(caps['guided_ready'],False)+""") consumed JOIN content c ON c.id=consumed.content_id LEFT JOIN swipes s ON s.user_id=:user AND s.content_id=c.id
 WHERE c.type IN ('movie','tv','series') AND (s.decision_kind IS NULL OR s.decision_kind NOT IN ('watched_liked','watched_disliked'))
 ), recent AS (SELECT content_id,title,decision_kind,decision_version,consumed FROM (
 SELECT s.content_id,c.title,s.decision_kind,s.decision_version,s.updated_at,(s.decision_kind IN ('watched_liked','watched_disliked') OR EXISTS(SELECT 1 FROM unrated u WHERE u.content_id=s.content_id)) consumed FROM swipes s JOIN content c ON c.id=s.content_id
 WHERE s.user_id=:user AND c.type IN ('movie','tv','series')
 UNION ALL SELECT u.content_id,u.title,'watched_unrated',u.decision_version,u.created_at,true FROM unrated u WHERE NOT EXISTS(SELECT 1 FROM swipes s WHERE s.user_id=:user AND s.content_id=u.content_id)
 ) entries ORDER BY updated_at DESC,content_id LIMIT 100)
 SELECT EXISTS(SELECT 1 FROM profiles WHERE id=:user) profile_exists,(SELECT COALESCE(jsonb_agg(to_jsonb(pt)),'[]'::jsonb) FROM positive_titles pt) positive_titles,(SELECT avatar_url FROM profiles WHERE id=:user) avatar_image,(SELECT jsonb_build_object('discovery_settings',discovery_settings,'genre_weights',genre_weights,'preferred_types',preferred_types) FROM user_preferences WHERE user_id=:user) preferences,
 (SELECT jsonb_object_agg(name,weight) FROM learned) learned,(SELECT count(*) FROM unrated) watched_unrated,
 (SELECT jsonb_build_object('intent',intent,'version',version,'feed_revision',feed_revision) FROM discovery_states WHERE user_id=:user) search,
 (SELECT jsonb_build_object('interested',count(*) FILTER(WHERE decision_kind='interested'),'superlike',count(*) FILTER(WHERE decision_kind='superlike'),
 'not_now_active',count(*) FILTER(WHERE decision_kind='not_now' AND s.updated_at>now()-interval '24 hours'),
 'not_now_expired',count(*) FILTER(WHERE decision_kind='not_now' AND s.updated_at<=now()-interval '24 hours'),
 'watched_liked',count(*) FILTER(WHERE decision_kind='watched_liked'),'watched_disliked',count(*) FILTER(WHERE decision_kind='watched_disliked'),
 'legacy_uncertified',count(*) FILTER(WHERE decision_kind IS NULL)) FROM swipes s JOIN content c ON c.id=s.content_id WHERE s.user_id=:user AND c.type IN ('movie','tv','series')) activity,
 (SELECT jsonb_build_object('saved',count(*),'watched',count(*) FILTER(WHERE watched),'remaining_super_likes',greatest(0,2-count(*) FILTER(WHERE (added_at AT TIME ZONE 'UTC')::date=(now() AT TIME ZONE 'UTC')::date))) FROM watchlist WHERE user_id=:user) vault,
 (SELECT COALESCE(jsonb_agg(to_jsonb(recent)),'[]'::jsonb) FROM recent) decisions,
 (SELECT count(*) FROM discovery_sessions WHERE user_id=:user AND status='CHOSEN') choices"""
 if not caps['guided_ready']:sql=sql.replace("(SELECT count(*) FROM discovery_sessions WHERE user_id=:user AND status='CHOSEN')",'0')
 from app.discovery.quota import used_sql
 sql=sql.replace("count(*) FILTER(WHERE (added_at AT TIME ZONE 'UTC')::date=(now() AT TIME ZONE 'UTC')::date)",'('+used_sql(caps['guided_ready'])+')')
 row=(await db.execute(text(sql),{'user':user_id,'genre_aliases':GENRE_ALIASES})).mappings().one()
 if not row['profile_exists']:raise HTTPException(404,detail={'code':'profile_missing'})
 saved=row['preferences'] or {};declared=declared_from_row(saved,vocab);weights=row['learned'] or {}
 positive={g:w for g,w in weights.items() if w>0};negative={g:w for g,w in weights.items() if w<0}
 effective,conflicts=effective_declared(declared)
 # Compatibility fields are an adapter, never copied back into legacy storage.
 compatibility={g:.7 for g in effective.favorite_genres};compatibility.update(positive)
 forbidden=[*declared.avoid_genres,*declared.blocked_genres,*negative]
 compatibility={g:w for g,w in compatibility.items() if not any(genre_keys(g)&genre_keys(blocked) for blocked in forbidden)}
 personality=identities(row['positive_titles'])
 return {'avatar_image':row['avatar_image'],'taste_identities':personality,'contract_version':2,'ready':True,'declared_preferences':declared.model_dump(mode='json'),
 'effective_preferences':effective.model_dump(mode='json'),'declared_conflicts':conflicts,
 'preferences_revision':preference_revision(declared),
 'declared_source':'discovery_settings' if saved.get('discovery_settings') else 'historical_preferences',
 'derived_taste':{'genre_weights':weights,'genre_labels':{g:matching_name(g,vocab['genres']) or g for g in weights},'positive_genres':positive,'negative_genres':negative,'rule':'current_watched_judgments_v1'},
 'legacy_preferences':{'genre_weights':saved.get('genre_weights') or {},'preferred_types':saved.get('preferred_types') or [],'used_as_declared_fallback':not bool(saved.get('discovery_settings'))},
 'activity':{**row['activity'],'watched_unrated':row['watched_unrated']},'vault':row['vault'],'decisions':row['decisions'],'decisions_limit':100,'search':row['search'],'confirmed_choices':row['choices'],'vocabulary':vocab,
 'preferred_genres':compatibility,'disliked_genres':negative,'category_weights':{c:1 for c in declared.categories},'preferred_tags':{},'preferred_moods':{}}
