"""Stable, catalogue-backed selections. No invented collaborative signal."""
from sqlalchemy import text
from datetime import date,timedelta
from app.discovery import store
from app.discovery.signals import effective_declared,derived_weights
from app.discovery.contracts import DiscoveryIntent
from app.discovery.catalog import catalog_cards
from app.discovery.ranking import hard_match
from app.discovery.adaptive import rank,features
from app.config.settings import get_settings

async def for_you(db,user):
    prefs,_=effective_declared(await store.preferences(db,user))
    intent=store.effective_intent(DiscoveryIntent(category=prefs.categories[0]),prefs)
    s=get_settings()
    cards=[]
    for category in prefs.categories:
        scoped=intent.model_copy(update={'category':category})
        cards.extend(c for _,c in await catalog_cards(db,intent=scoped) if c.get('image_url') and hard_match(c,scoped,s.discovery_region,s.discovery_availability_max_days))
    from app.discovery.consumption import consumed_sql
    from app.discovery.store import capabilities
    guided_ready=(await capabilities(db))['guided_ready'];excluded=consumed_sql(guided_ready)
    if guided_ready:excluded+=" UNION SELECT d.content_id FROM discovery_session_decisions d JOIN discovery_sessions s ON s.id=d.session_id AND s.user_id=d.user_id JOIN discovery_states current_search ON current_search.user_id=s.user_id AND current_search.feed_revision=s.feed_revision WHERE d.user_id=:user AND d.decision_kind='not_now' AND s.status IN ('ACTIVE','READY')"
    consumed=set(map(str,(await db.scalars(text(excluded),{'user':user})).all()))
    ranked=[c for c in rank(cards,prefs,await derived_weights(db,user),intent,[],str(user)) if c['id'] not in consumed]
    chosen=[]
    def pick(pool,label):
        candidate=next((c for c in pool if c['id'] not in {i['id'] for i in chosen}),None)
        if candidate:chosen.append({**candidate,'selection_label':label})
    personal=bool(ranked and any(p['source'] in ('declared','watched') and p['value']>0 for p in ranked[0]['affinity']['contributions']))
    pick(ranked,'Vicino ai tuoi gusti' if personal else 'Dal catalogo')
    lead=features(chosen[0])['genres'] if chosen else set()
    pick([c for c in ranked if features(c)['genres'] and not features(c)['genres']&lead],'Da esplorare')
    # Release date and popularity are real catalogue metadata, not social proof.
    recent=[c for c in ranked if (c.get('release_date') or '')>=(date.today()-timedelta(days=365)).isoformat()]
    pick(sorted(recent,key=lambda c:c.get('release_date') or '',reverse=True),'Uscita nell’ultimo anno')
    pick(sorted([c for c in ranked if (c.get('popularity') or 0)>0],key=lambda c:c.get('popularity') or 0,reverse=True),'Popolare nel catalogo')
    for c in ranked:
        if len(chosen)>=5:break
        pick([c],'Un’altra possibilità')
    return {'version':'curation-v1','items':chosen}
