from datetime import datetime, timezone
from sqlalchemy import select, text
from app.models.entities import Content
from app.schemas import ContentOut
from app.config.beta import ACTIVE_STORAGE_TYPES
from app.config.settings import get_settings
from datetime import timedelta
from weakref import WeakKeyDictionary
from time import monotonic,perf_counter
from app.discovery.timing import timings
_vocabulary=WeakKeyDictionary()


CATALOG_SELECT="""SELECT c.*,m.runtime_minutes,s.episode_runtime_minutes,
      COALESCE((SELECT jsonb_agg(g.name ORDER BY g.name) FROM content_genres cg JOIN genres g ON g.id=cg.genre_id WHERE cg.content_id=c.id),'[]'::jsonb) genre_names,
      COALESCE((SELECT jsonb_agg(t.name ORDER BY t.name) FROM content_tags ct JOIN tags t ON t.id=ct.tag_id WHERE ct.content_id=c.id),'[]'::jsonb) tag_names,
      COALESCE((SELECT jsonb_agg(jsonb_build_object('provider_id',p.id::text,'name',p.name,'catalog_id',p.tmdb_id,'region',cp.region_code,'mode',cp.availability_type,
        'url',cp.url,'checked_at',cp.checked_at,'source',cp.data_source)) FROM content_providers cp JOIN providers p ON p.id=cp.provider_id WHERE cp.content_id=c.id),'[]'::jsonb) saved_offers
      FROM content c LEFT JOIN movie_details m ON m.content_id=c.id LEFT JOIN series_details s ON s.content_id=c.id
"""

async def catalog_cards(db, ids=None, *, intent=None):
    started=perf_counter()
    if ids is not None and not ids:return []
    sql=CATALOG_SELECT+' WHERE c.type=ANY(:types)'
    params={'types':list(ACTIVE_STORAGE_TYPES)}
    if intent is not None:
        from app.config.beta import canonical_category
        params['types']=[kind for kind in ACTIVE_STORAGE_TYPES if canonical_category(kind)==intent.category]
        if intent.max_minutes:
            column='s.episode_runtime_minutes' if intent.category=='tv' else 'm.runtime_minutes'
            sql+=' AND '+column+'<=:max_minutes';params['max_minutes']=intent.max_minutes
    if ids is not None:sql+=' AND c.id=ANY(:ids)';params['ids']=ids
    sql+=' ORDER BY c.id LIMIT 10000'
    rows=(await db.execute(text(sql),params)).mappings().all()
    result=serialize_rows(rows)
    record=timings.get()
    if record is not None:record['catalog']=record.get('catalog',0)+(perf_counter()-started)*1000
    return result


def serialize_rows(rows):
    from types import SimpleNamespace
    from app.config.beta import canonical_category
    settings=get_settings();now=datetime.now(timezone.utc);result=[]
    for row in rows:
        values=dict(row)
        if isinstance(values.get('release_date'),str):values['release_date']=__import__('datetime').date.fromisoformat(values['release_date']);row=values
        content=SimpleNamespace(**values)
        content.content_type=canonical_category(row['type']);content.genres=row['genre_names'];content.tags=row['tag_names'];content.moods=[]
        content.image_url=row['cover_url'];content.rating=float(row['average_rating'] or 0);content.popularity=float(row['popularity_score'] or 0)
        content.release_year=row['release_date'].year if row['release_date'] else None
        content.external_url=row['official_url'] or row['preview_url'];content.language=row['original_language']
        card=ContentOut.model_validate(content).model_dump(mode='json')
        current_offers=[]
        for offer in row['saved_offers']:
            checked=datetime.fromisoformat(offer['checked_at']) if offer['checked_at'] else None
            if offer['source']=='tmdb/justwatch' and offer['region']==settings.discovery_region and checked and now-timedelta(days=settings.discovery_availability_max_days)<=checked<=now:
                current_offers.append(offer)
        card.update(runtime_minutes=row['runtime_minutes'],episode_runtime_minutes=row['episode_runtime_minutes'],is_adult=row['is_adult'],
          release_date=row['release_date'].isoformat() if row['release_date'] else None,language=row['original_language'],country=row['country_code'],
          series_status=row['status'],availability=current_offers,availability_status='verified' if current_offers else 'unknown',
          catalog_updated_at=row['updated_at'].isoformat() if isinstance(row.get('updated_at'),datetime) else row.get('updated_at'),
          compatibility_score=None,confidence_score=None,community_signal=None,ai_reason=None)
        result.append((content,card))
    return result


async def vocabulary(db):
    if 'gaas_vocabulary' in db.info:return db.info['gaas_vocabulary']
    cached=_vocabulary.get(db.bind)
    if cached and cached[0]>monotonic():
        db.info['gaas_vocabulary']=cached[1];return cached[1]
    genre_rows=(await db.execute(text("SELECT g.name,array_agg(DISTINCT c.type) types FROM genres g JOIN content_genres cg ON cg.genre_id=g.id JOIN content c ON c.id=cg.content_id WHERE c.type IN ('movie','tv','series') GROUP BY g.name ORDER BY g.name"))).mappings().all()
    genres=[row['name'] for row in genre_rows]
    settings=get_settings()
    platforms = (await db.execute(text('''SELECT p.id,p.name,p.tmdb_id,
      count(cp.content_id) verified_offer_count,
      array_remove(array_agg(DISTINCT cp.availability_type),NULL) verified_modes
      FROM providers p LEFT JOIN content_providers cp ON cp.provider_id=p.id
        AND cp.region_code=:region AND cp.data_source='tmdb/justwatch'
        AND cp.checked_at<=now() AND cp.checked_at>=now()-:age*interval '1 day'
      GROUP BY p.id,p.name,p.tmdb_id ORDER BY p.name'''),
      {'region':settings.discovery_region,'age':settings.discovery_availability_max_days})).mappings().all()
    from app.config.platforms import platform_metadata
    from app.discovery.genres import genre_options
    result={'genres': genres, 'genre_options':genre_options(genre_rows), 'platforms': [platform_metadata(row,settings.discovery_region) for row in platforms]}
    db.info['gaas_vocabulary']=result
    _vocabulary[db.bind]=(monotonic()+30,result)
    return result
