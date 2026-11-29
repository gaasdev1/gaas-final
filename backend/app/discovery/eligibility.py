"""Owned exclusions for card/candidate delivery, distinct from final proposals.

SQL fragments accept only internal aliases. Informational title lookup does not
use these predicates. Saved but unconsumed titles remain eligible for Match.
"""
from app.discovery.consumption import consumed_sql

def current_discard_sql(guided_ready,alias='s'):
    if not guided_ready:return alias+".updated_at>now()-interval '24 hours'"
    return """EXISTS(SELECT 1 FROM discovery_session_decisions sd
      JOIN discovery_sessions ds ON ds.id=sd.session_id AND ds.user_id=sd.user_id
      JOIN discovery_states current_search ON current_search.user_id=ds.user_id
        AND current_search.feed_revision=ds.feed_revision
      WHERE sd.user_id="""+alias+""".user_id AND sd.content_id="""+alias+""".content_id
        AND sd.decision_kind='not_now' AND ds.status IN ('ACTIVE','READY'))"""

def proposable_sql(guided_ready,content='c.id'):
    return """NOT EXISTS(SELECT 1 FROM ("""+consumed_sql(guided_ready)+""") consumed
      WHERE consumed.content_id="""+content+""")
      AND NOT EXISTS(SELECT 1 FROM watchlist w_ex WHERE w_ex.user_id=:user AND w_ex.content_id="""+content+""")
      AND NOT EXISTS(SELECT 1 FROM swipes s_ex WHERE s_ex.user_id=:user AND s_ex.content_id="""+content+"""
        AND (s_ex.decision_kind IS DISTINCT FROM 'not_now' OR """+current_discard_sql(guided_ready,'s_ex')+"""))"""
