"""Only explicit Super receipts consume Super quota; ordinary bookmarks never do."""
from sqlalchemy import text

def used_sql(receipts=True):
    legacy="SELECT w.content_id FROM watchlist w JOIN swipes s ON s.user_id=w.user_id AND s.content_id=w.content_id WHERE w.user_id=:user AND s.decision_kind='superlike' AND (w.added_at AT TIME ZONE 'UTC')::date=(now() AT TIME ZONE 'UTC')::date"
    if not receipts:return 'SELECT count(*) FROM ('+legacy+') super_events'
    return """SELECT count(DISTINCT content_id) FROM (
      SELECT content_id FROM decision_receipts WHERE user_id=:user AND decision_kind='superlike'
      AND (created_at AT TIME ZONE 'UTC')::date=(now() AT TIME ZONE 'UTC')::date
      AND COALESCE((response->>'super_consumed')::boolean,(response->>'vault_updated')::boolean,false)
      AND NOT COALESCE((response->>'duplicate')::boolean,false)
      UNION """+legacy+" AND NOT EXISTS(SELECT 1 FROM decision_receipts r WHERE r.user_id=w.user_id AND r.content_id=w.content_id AND r.decision_kind='superlike')) super_events"

async def used(db,user,receipts=True):
    return (await db.scalar(text(used_sql(receipts)),{'user':user})) or 0
