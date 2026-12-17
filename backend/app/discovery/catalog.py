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

RUNTIME_PROJECTION="CASE WHEN c.type='movie' THEN m.runtime_minutes END AS runtime_minutes,s.episode_runtime_minutes"

CATALOG_SELECT="""SELECT c.*,"""+RUNTIME_PROJECTION+""",
      COALESCE((SELECT jsonb_agg(g.name ORDER BY g.name) FROM content_genres cg JOIN genres g ON g.id=cg.genre_id WHERE cg.content_id=c.id),'[]'::jsonb) genre_names,
      COALESCE((SELECT jsonb_agg(t.name ORDER BY t.name) FROM content_tags ct JOIN tags t ON t.id=ct.tag_id WHERE ct.content_id=c.id),'[]'::jsonb) tag_names,
      COALESCE((SELECT jsonb_agg(jsonb_build_object('provider_id',p.id::text,'name',p.name,'catalog_id',p.tmdb_id,'region',cp.region_code,'mode',cp.availability_type,
        'url',cp.url,'checked_at',cp.checked_at,'source',cp.data_source,'logo_url',p.logo_url)) FROM content_providers cp JOIN providers p ON p.id=cp.provider_id WHERE cp.content_id=c.id),'[]'::jsonb) saved_offers
      FROM content c LEFT JOIN movie_details m ON m.content_id=c.id LEFT JOIN series_details s ON s.content_id=c.id
"""

def catalog_query(ids=None, *, intent=None, ranking=False, include_inactive=False):
    if include_inactive and (ids is None or intent is not None):
        raise ValueError('Inactive categories require explicit content IDs without discovery filters.')
    # Public cards retain their original query and offer ordering. Ranking only
    # transfers the fields consumed by hard_match/features/rank, not rich cards.
    fields='c.id,c.type,c.title,c.cover_url,c.release_date,c.original_language,c.popularity_score,c.average_rating,c.rating_count,c.source,c.is_adult'
    sql=(('SELECT '+fields+','+RUNTIME_PROJECTION+' FROM content c '
      'LEFT JOIN movie_details m ON m.content_id=c.id LEFT JOIN series_details s ON s.content_id=c.id') if ranking else CATALOG_SELECT)+(' WHERE TRUE' if include_inactive else ' WHERE c.type=ANY(:types)')
    params={} if include_inactive else {'types':list(ACTIVE_STORAGE_TYPES)}
    if intent is not None:
        from app.config.beta import canonical_category
        params['types']=[kind for kind in ACTIVE_STORAGE_TYPES if canonical_category(kind)==intent.category]
        if intent.min_year is not None:sql+=' AND c.release_date>=make_date(:min_year,1,1)';params['min_year']=intent.min_year
        if intent.max_year is not None:sql+=' AND c.release_date<=make_date(:max_year,12,31)';params['max_year']=intent.max_year
        if intent.min_public_rating is not None:
            sql+=" AND c.source='tmdb' AND c.rating_count>0 AND c.average_rating>=:min_public_rating AND c.average_rating<=10"
            params['min_public_rating']=intent.min_public_rating
        if intent.max_minutes:
            column='s.episode_runtime_minutes' if intent.category=='tv' else 'm.runtime_minutes'
            sql+=' AND '+column+'<=:max_minutes';params['max_minutes']=intent.max_minutes
    if ids is not None:sql+=' AND c.id=ANY(:ids)';params['ids']=ids
    sql+=' ORDER BY c.id LIMIT 10000'
    if not ranking:return sql,params
    # Offer details are irrelevant when availability is not a hard constraint.
    offers="'[]'::jsonb"
    if intent.platform_required:
        offers="""COALESCE((SELECT jsonb_agg(jsonb_build_object(
          'provider_id',p.id::text,'name',p.name,'catalog_id',p.tmdb_id,
          'region',cp.region_code,'mode',cp.availability_type,'url',cp.url,
          'checked_at',cp.checked_at,'source',cp.data_source))
          FROM content_providers cp JOIN providers p ON p.id=cp.provider_id
          WHERE cp.content_id=c.id),'[]'::jsonb)"""
    return """WITH selected AS MATERIALIZED ("""+sql+"""),
      genre_values AS (
        SELECT cg.content_id,jsonb_agg(g.name ORDER BY g.name) names
        FROM content_genres cg JOIN selected c ON c.id=cg.content_id
        JOIN genres g ON g.id=cg.genre_id GROUP BY cg.content_id),
      tag_values AS (
        SELECT ct.content_id,jsonb_agg(t.name ORDER BY t.name) names
        FROM content_tags ct JOIN selected c ON c.id=ct.content_id
        JOIN tags t ON t.id=ct.tag_id GROUP BY ct.content_id)
      SELECT c.*,COALESCE(g.names,'[]'::jsonb) genre_names,
        COALESCE(t.names,'[]'::jsonb) tag_names,"""+offers+""" saved_offers
      FROM selected c LEFT JOIN genre_values g ON g.content_id=c.id
      LEFT JOIN tag_values t ON t.content_id=c.id ORDER BY c.id""",params


def current_offers(offers,settings,now):
    result=[]
    for offer in offers:
        checked=datetime.fromisoformat(offer['checked_at']) if offer['checked_at'] else None
        if offer['source']=='tmdb/justwatch' and offer['region']==settings.discovery_region and checked and now-timedelta(days=settings.discovery_availability_max_days)<=checked<=now:
            result.append(offer)
    return result


def availability_presentation(saved_offers, settings, now):
    current = current_offers(saved_offers, settings, now)
    recognized_modes = {'flatrate', 'free', 'ads', 'rent', 'buy'}
    relevant_dates = [
        offer['checked_at'] for offer in saved_offers
        if offer['source'] == 'tmdb/justwatch' and offer['region'] == settings.discovery_region
        and offer['mode'] in recognized_modes and offer['checked_at']
        and datetime.fromisoformat(offer['checked_at']) <= now
    ]
    latest = max(relevant_dates, key=datetime.fromisoformat, default=None)
    has_current = any(offer['mode'] in recognized_modes for offer in current)
    return {
        'availability': current,
        'availability_status': 'verified' if has_current else 'stale' if latest else 'unknown',
        'availability_region': settings.discovery_region,
        'availability_max_age_days': settings.discovery_availability_max_days,
        'availability_checked_at': latest,
    }


def audience_rating(row):
    value=row.get('average_rating')
    if row.get('source')!='tmdb' or not (row.get('rating_count') or 0)>0 or value is None:return None
    value=float(value)
    return value if 0<=value<=10 else None


async def ranking_cards(db,*,intent,ids=None):
    from app.config.beta import canonical_category
    if ids is not None and not ids:return []
    started=perf_counter();sql,params=catalog_query(ids,intent=intent,ranking=True)
    rows=(await db.execute(text(sql),params)).mappings().all()
    settings=get_settings();now=datetime.now(timezone.utc);cards=[]
    for row in rows:
        released=row['release_date']
        cards.append({'id':str(row['id']),'title':row['title'],'content_type':canonical_category(row['type']),
          'genres':row['genre_names'],'tags':row['tag_names'],'image_url':row['cover_url'],
          'release_date':released.isoformat() if released else None,'release_year':released.year if released else None,
          'runtime_minutes':row['runtime_minutes'],'episode_runtime_minutes':row['episode_runtime_minutes'],
          'language':row['original_language'],'popularity':float(row['popularity_score'] or 0),'rating':float(row['average_rating'] or 0),'is_adult':row['is_adult'],
          'audience_rating':audience_rating(row),'audience_rating_source':'TMDB' if audience_rating(row) is not None else None,
          'availability':current_offers(row['saved_offers'],settings,now)})
    record=timings.get()
    if record is not None:record['catalog']=record.get('catalog',0)+(perf_counter()-started)*1000
    return cards


async def catalog_cards(db, ids=None, *, intent=None, include_inactive=False):
    started=perf_counter()
    if ids is not None and not ids:return []
    sql,params=catalog_query(ids,intent=intent,include_inactive=include_inactive)
    rows=(await db.execute(text(sql),params)).mappings().all()
    result=serialize_rows(rows)
    record=timings.get()
    if record is not None:record['catalog']=record.get('catalog',0)+(perf_counter()-started)*1000
    return result


def serialize_rows(rows):
    from app.discovery.timing import span
    with span('serialization'):return _serialize_rows(rows)


def _serialize_rows(rows):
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
        availability=availability_presentation(row['saved_offers'],settings,now)
        card.update(runtime_minutes=row['runtime_minutes'],episode_runtime_minutes=row['episode_runtime_minutes'],is_adult=row['is_adult'],
          release_date=row['release_date'].isoformat() if row['release_date'] else None,language=row['original_language'],country=row['country_code'],
          series_status=row['status'],**availability,
          catalog_updated_at=row['updated_at'].isoformat() if isinstance(row.get('updated_at'),datetime) else row.get('updated_at'),
          audience_rating=audience_rating(row),audience_rating_source='TMDB' if audience_rating(row) is not None else None,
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
    platforms = (await db.execute(text('''SELECT p.id,p.name,p.tmdb_id,p.logo_url,
      count(cp.content_id) verified_offer_count,
      array_remove(array_agg(DISTINCT cp.availability_type),NULL) verified_modes
      FROM providers p LEFT JOIN content_providers cp ON cp.provider_id=p.id
        AND cp.region_code=:region AND cp.data_source='tmdb/justwatch'
        AND cp.checked_at<=now() AND cp.checked_at>=now()-:age*interval '1 day'
      GROUP BY p.id,p.name,p.tmdb_id,p.logo_url ORDER BY p.name'''),
      {'region':settings.discovery_region,'age':settings.discovery_availability_max_days})).mappings().all()
    from app.config.platforms import platform_metadata
    from app.discovery.genres import genre_options
    result={'genres': genres, 'genre_options':genre_options(genre_rows), 'platforms': [platform_metadata(row,settings.discovery_region) for row in platforms]}
    db.info['gaas_vocabulary']=result
    _vocabulary[db.bind]=(monotonic()+30,result)
    return result
