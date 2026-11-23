"""One round trip for owned snapshot, exclusions and card metadata; no private cache."""
from uuid import UUID
from sqlalchemy import text
from fastapi import HTTPException
from app.discovery.catalog import CATALOG_SELECT,serialize_rows
from app.discovery.contracts import DiscoveryIntent
from app.discovery.ranking import hard_match
from app.discovery.store import require_ready
from app.config.beta import ACTIVE_STORAGE_TYPES
from app.config.settings import get_settings

async def read_snapshot(db,user,revision,offset=0,limit=20,*,bootstrap=False):
    """Owned SELECT only; also used for read-only latency checks. No delivery/commit."""
    await require_ready(db)
    private_columns=',d.conversation,d.version' if bootstrap else ''
    from app.discovery.quota import used_sql
    from app.discovery.store import capabilities
    quota_query=used_sql((await capabilities(db))['guided_ready'])
    private_result="(SELECT jsonb_build_object('intent',intent,'conversation',conversation,'version',version,'feed_revision',feed_revision) FROM owned) state,("+quota_query+") super_used," if bootstrap else ''
    scoped="EXISTS(SELECT 1 FROM discovery_session_decisions sd JOIN discovery_sessions ds ON ds.id=sd.session_id AND ds.user_id=sd.user_id JOIN discovery_states current_search ON current_search.user_id=ds.user_id AND current_search.feed_revision=ds.feed_revision WHERE sd.user_id=s.user_id AND sd.content_id=s.content_id AND sd.decision_kind='not_now' AND ds.status IN ('ACTIVE','READY'))" if (await capabilities(db))['guided_ready'] else "s.updated_at>now()-interval '24 hours'"
    from app.discovery.consumption import consumed_sql
    consumption=consumed_sql((await capabilities(db))['guided_ready'])
    query='''WITH owned AS (
      SELECT d.intent,d.feed_revision,d.candidate_ids,d.seen_ids,COALESCE(pref.discovery_settings->'blocked_genres','[]'::jsonb) blocked_genres'''+private_columns+''' FROM discovery_states d JOIN profiles p ON p.id=d.user_id LEFT JOIN user_preferences pref ON pref.user_id=d.user_id
      WHERE d.user_id=:user AND d.initialized=true),
      offered AS (
        SELECT ids.id,ids.pos,COALESCE(s.decision_version,0) decision_version FROM owned o
        CROSS JOIN LATERAL unnest(o.candidate_ids) WITH ORDINALITY ids(id,pos)
        LEFT JOIN swipes s ON s.user_id=:user AND s.content_id=ids.id
        LEFT JOIN watchlist w ON w.user_id=:user AND w.content_id=ids.id
        WHERE ids.pos>:offset AND o.feed_revision=COALESCE(:revision,o.feed_revision) AND w.id IS NULL AND ids.id NOT IN ('''+consumption+''')
        AND (s.id IS NULL OR (s.decision_kind='not_now' AND NOT ('''+scoped+''')))
        ORDER BY ids.pos LIMIT :limit),
      cards AS ('''+CATALOG_SELECT.replace('SELECT c.*,','SELECT c.*,f.pos,f.decision_version,(c.id=ANY(o.seen_ids)) was_seen,').replace('FROM content c LEFT JOIN','FROM content c JOIN offered f ON f.id=c.id CROSS JOIN owned o LEFT JOIN')+'''
        WHERE c.type=ANY(:types))
      SELECT '''+private_result+''' EXISTS(SELECT 1 FROM profiles WHERE id=:user) profile_exists,
      (SELECT jsonb_build_object('intent',intent,'revision',feed_revision,'count',cardinality(candidate_ids),'blocked_genres',blocked_genres) FROM owned) meta,
      (SELECT COALESCE(jsonb_agg(to_jsonb(cards) ORDER BY pos),'[]'::jsonb) FROM cards) rows,
      (SELECT max(pos) FROM offered) position'''
    row=(await db.execute(text(query),{'user':user,'offset':offset,'revision':revision,'limit':limit,'types':list(ACTIVE_STORAGE_TYPES)})).mappings().one()
    return row

async def page(db,user,revision,offset=0,limit=20,*,bootstrap=False):
    row=await read_snapshot(db,user,revision,offset,limit,bootstrap=bootstrap)
    if not row['profile_exists']:raise HTTPException(404,detail={'code':'profile_missing'})
    meta=row['meta']
    if not meta:raise HTTPException(409,detail={'code':'discovery_not_initialized'})
    if revision is not None and meta['revision']!=revision:raise HTTPException(409,detail={'code':'stale_feed'})
    revision=meta['revision']
    from app.discovery.store import effective_intent
    from app.discovery.contracts import DurablePreferences
    intent=effective_intent(DiscoveryIntent.model_validate(meta['intent']),DurablePreferences(blocked_genres=meta['blocked_genres']));settings=get_settings();items=[];new=[]
    for raw,(_,card) in zip(row['rows'],serialize_rows(row['rows'])):
        if not hard_match(card,intent,settings.discovery_region,settings.discovery_availability_max_days):continue
        reasons=[]
        if intent.max_minutes:reasons.append(f'Massimo {intent.max_minutes} minuti'+(' per episodio' if intent.category=='tv' else ''))
        if intent.platform_required:reasons.append('Disponibilità memorizzata per '+settings.discovery_region+' nella modalità richiesta')
        if intent.moods:reasons.append('Mood interpretato come orientamento sui generi')
        card.update(ai_reason='. '.join(reasons) or 'Proposta dal catalogo, ordinata usando preferenze ed esplorazione.',explanation_source='discovery-v1',decision_version=raw['decision_version'])
        items.append(card)
        if not raw['was_seen']:new.append(UUID(card['id']))
    if new:
        await db.execute(text('''UPDATE discovery_states SET seen_ids=ARRAY(
          SELECT id FROM unnest(seen_ids||CAST(:ids AS uuid[])) WITH ORDINALITY x(id,n)
          GROUP BY id ORDER BY max(n) DESC LIMIT 10000) WHERE user_id=:user AND feed_revision=:revision'''),{'ids':new,'user':user,'revision':revision})
    await db.commit()
    position=row['position'];empty=None if items else ('availability_not_verified' if intent.platform_required else 'filters_too_restrictive' if any([intent.genres,intent.exclude_genres,intent.max_minutes,intent.languages]) else 'catalog_exhausted')
    result={'items':items,'revision':revision,'next_offset':position if position is not None and position<meta['count'] else None,'candidate_count':meta['count'],'empty_reason':empty,'region':settings.discovery_region,'language':settings.discovery_language,'mood_mapping':'genres-v1','exploration_share':.2}
    return (row['state'],result,max(0,2-row['super_used'])) if bootstrap else result
