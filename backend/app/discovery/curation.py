"""Per te only: deterministic 10 personal / 5 popular, six-hour windows.
No changes to Match rank/readiness, no writes, no synthetic social signals.
"""
from sqlalchemy import text
from datetime import datetime,timezone,timedelta
from app.discovery import store
from app.discovery.signals import effective_declared,derived_weights
from app.discovery.contracts import DiscoveryIntent
from app.discovery.catalog import catalog_cards,ranking_cards
from app.discovery.ranking import hard_match
from app.discovery.adaptive import rank
from app.config.settings import get_settings
WINDOW_SECONDS=6*60*60

def mix_selection(ranked,window):
    # Rotate a bounded, high-ranked pool, not the complete catalogue.
    def rotate(pool,cap,step):
        top=pool[:cap]
        if not top:return []
        start=(window*step)%len(top)
        return top[start:]+top[:start]
    personal=rotate(ranked,30,10)
    popular=rotate(sorted([c for c in ranked if (c.get('popularity') or 0)>0],key=lambda c:(-c['popularity'],-c['affinity']['score'],str(c['id']))),20,5)
    chosen=[];used=set()
    for slot in range(15):
        group='popular' if slot%3==2 else 'personalized'
        pool=popular if group=='popular' else personal
        candidate=next((c for c in pool if c['id'] not in used),None)
        if candidate is None:
            candidate=next((c for c in ranked if c['id'] not in used),None);group='personalized'
        if candidate is None:break
        supported=any(p['value']>0 and (p['source'] in ('declared','watched','direct_interest') or p['source'].startswith('session_')) for p in candidate['affinity']['contributions'])
        if group=='popular':label='Popolare nel catalogo'
        elif supported:label='Vicino ai tuoi gusti'
        else:group='catalog';label='Da esplorare nel catalogo'
        chosen.append({**candidate,'selection_group':group,'selection_label':label});used.add(candidate['id'])
    return chosen

async def for_you(db,user,category=None,now=None):
    prefs,_=effective_declared(await store.preferences(db,user))
    intent=store.effective_intent(DiscoveryIntent(category=category or prefs.categories[0]),prefs)
    s=get_settings()
    cards=[c for c in await ranking_cards(db,intent=intent) if c.get('image_url') and hard_match(c,intent,s.discovery_region,s.discovery_availability_max_days)]
    from app.discovery.consumption import consumed_sql
    guided_ready=(await store.capabilities(db))['guided_ready'];excluded=consumed_sql(guided_ready)
    if guided_ready:excluded+=" UNION SELECT d.content_id FROM discovery_session_decisions d JOIN discovery_sessions s ON s.id=d.session_id AND s.user_id=d.user_id JOIN discovery_states current_search ON current_search.user_id=s.user_id AND current_search.feed_revision=s.feed_revision WHERE d.user_id=:user AND d.decision_kind='not_now' AND s.status IN ('ACTIVE','READY')"
    # Same owned operation snapshot: exclusions, current interests and learned
    # weights need one round trip, not three serial SELECTs.
    from app.discovery.signals import DERIVED_SQL,GENRE_ALIASES
    interest_sql="""SELECT d.content_id,d.decision_kind FROM discovery_session_decisions d
          JOIN discovery_sessions s ON s.id=d.session_id AND s.user_id=d.user_id
          JOIN discovery_states ds ON ds.user_id=s.user_id AND ds.feed_revision=s.feed_revision
          WHERE d.user_id=:user AND s.category=:category AND s.status IN ('ACTIVE','READY','CHOSEN')
          AND d.decision_kind IN ('interested','superlike') ORDER BY d.content_id"""
    interests_sql="(SELECT COALESCE(jsonb_agg(to_jsonb(i) ORDER BY i.content_id),'[]'::jsonb) FROM ("+interest_sql+") i)" if guided_ready else "'[]'::jsonb"
    snapshot=(await db.execute(text('SELECT ARRAY('+excluded+') consumed,'+interests_sql+" interests,(SELECT COALESCE(jsonb_object_agg(name,weight),'{}'::jsonb) FROM ("+DERIVED_SQL+') l) learned'),
      {'user':user,'category':intent.category,'genre_aliases':GENRE_ALIASES})).mappings().one()
    consumed=set(map(str,snapshot['consumed']))
    interests=[r for r in snapshot['interests'] if str(r['content_id']) not in consumed]
    ranked=[c for c in rank(cards,prefs,snapshot['learned'],intent,interests,str(user)) if c['id'] not in consumed]
    instant=now or datetime.now(timezone.utc);window=int(instant.timestamp())//WINDOW_SECONDS
    selection=mix_selection(ranked,window)
    # Hydrate only the final cards; the same formula, order and six-hour window.
    # A read-only repeatable-read caller can compare both implementations exactly.
    from uuid import UUID
    rich={c['id']:c for _,c in await catalog_cards(db,ids=[UUID(c['id']) for c in selection],intent=intent)}
    items=[{**rich[c['id']],**{k:c[k] for k in ('affinity','selection_group','selection_label')}} for c in selection if c['id'] in rich]
    return {'version':'curation-v2-mix-6h','category':intent.category,'refresh_after':datetime.fromtimestamp((window+1)*WINDOW_SECONDS,timezone.utc).isoformat(),'items':items}
