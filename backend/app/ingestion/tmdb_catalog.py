"""Controlled CLI. Preview is default; never imported/executed by server startup."""
import argparse
import asyncio
import hashlib
import json
import re
import unicodedata
from datetime import date,datetime,timezone
from pathlib import Path
from uuid import uuid4
from urllib.parse import urlparse
import httpx
from sqlalchemy import text,select,func,and_,or_,case
from sqlalchemy.dialects.postgresql import insert
from app.config.settings import get_settings
from app.db import SessionLocal,dispose_engine
from app.models.entities import Content,Genre,Tag,ContentGenre,ContentTag
from app.services.external_clients import ExternalApiClient
from app.ingestion.normalizers import clean_html
from app.discovery.store import schema_ready
from sqlalchemy.exc import SQLAlchemyError


class IngestionLimit(Exception):
    def __init__(self,reason,counts,requests):
        self.report={'status':'limited','reason':reason,'results':dict(counts),'requests':requests}

class CheckpointUnavailable(Exception):pass


PRIMARY_LANGUAGE='it-IT'
FALLBACK_LANGUAGE='en-US'
PROVIDER_AVAILABILITY_MODES=('flatrate','free','ads','rent','buy')
_ITALIAN_STRONG_MARKERS=frozenset({
    'che','dall','dalla','dalle','della','delle','degli','dello','gli','il','mentre',
    'non','questa','queste','questo','sono','sua','suo','\u00e8','italiano','italiana',
    'italiani','italiane','inglese',
})
_ITALIAN_WEAK_MARKERS=frozenset({
    'anche','con','candidato','candidata','descrizione','di','dopo','fra','gatto',
    'giovane','donna','nuova','nuove','nuovo','nuovi','per','prima','protagonista',
    'racconta','titolo','titoli','tra','un','una','uno','vita','amore','bella',
})
_ENGLISH_STRONG_MARKERS=frozenset({
    'after','and','are','be','but','by','does','english','for','from','has','have',
    'her','his','into','is','not','of','on','she','that','the','their','these','this',
    'those','to','was','we','were','when','which','while','who','with','you',
})
_ENGLISH_WEAK_MARKERS=frozenset({
    'all','cat','changes','charming','everything','experiences','flows','follows',
    'hunts','lecture','life','new','overview','refresh','remains','room','supportive',
    'title','two','various',
})
_AMBIGUOUS_LANGUAGE_MARKERS=frozenset({
    'a','as','casa','in','it','la','lo','no','serie','series',
})


def _valid_text(value):
    if not isinstance(value,str):return None
    value=value.strip()
    return value or None


def _effective_text_language(value):
    value=_valid_text(value)
    if not value:return None
    normalized=unicodedata.normalize('NFKC',value).casefold()
    letters=[character for character in normalized if character.isalpha()]
    if not letters or any(not unicodedata.name(character,'').startswith('LATIN ') for character in letters):
        return None
    words=set(re.findall(r'[^\W\d_]+',normalized,flags=re.UNICODE))
    if len(words)<2:return None
    words-=_AMBIGUOUS_LANGUAGE_MARKERS
    italian_strong=words&_ITALIAN_STRONG_MARKERS
    italian_weak=words&_ITALIAN_WEAK_MARKERS
    english_strong=words&_ENGLISH_STRONG_MARKERS
    english_weak=words&_ENGLISH_WEAK_MARKERS
    if italian_strong and (english_strong or english_weak):return None
    if english_strong and (italian_strong or italian_weak):return None
    if italian_strong:return PRIMARY_LANGUAGE
    if english_strong:return FALLBACK_LANGUAGE
    if len(italian_weak)>=2 and not english_weak:return PRIMARY_LANGUAGE
    if len(english_weak)>=2 and not italian_weak:return FALLBACK_LANGUAGE
    return None


def _select_localized_text(primary_value,fallback_value):
    primary=_valid_text(primary_value)
    fallback=_valid_text(fallback_value)
    primary_language=_effective_text_language(primary)
    fallback_language=_effective_text_language(fallback)
    if primary_language==PRIMARY_LANGUAGE:return primary,PRIMARY_LANGUAGE
    if fallback_language==PRIMARY_LANGUAGE:return fallback,PRIMARY_LANGUAGE
    if fallback_language==FALLBACK_LANGUAGE:return fallback,FALLBACK_LANGUAGE
    if primary_language==FALLBACK_LANGUAGE:return primary,FALLBACK_LANGUAGE
    if primary:return primary,None
    if fallback:return fallback,None
    return None,None


def _valid_overview(details):
    value=details.get('overview')
    return _valid_text(clean_html(value) if isinstance(value,str) else None)


def _title_key(media_type):
    return 'title' if media_type=='movie' else 'name'


def _poster_path(details):
    value=_valid_text(details.get('poster_path'))
    return value if value and value.startswith('/') else None


def _needs_english_details(details,media_type):
    return (
        _effective_text_language(details.get(_title_key(media_type)))!=PRIMARY_LANGUAGE
        or _effective_text_language(_valid_overview(details))!=PRIMARY_LANGUAGE
        or _poster_path(details) is None
    )


def _translation_status(title_language,description_language):
    if title_language==PRIMARY_LANGUAGE and description_language==PRIMARY_LANGUAGE:return 'not_needed'
    if FALLBACK_LANGUAGE in (title_language,description_language):return 'pending'
    return 'unknown'


def _preview_entry(values,media_type,details,english_details,offers,region):
    fallback_fields=[]
    if values['title_language']==FALLBACK_LANGUAGE:fallback_fields.append('title')
    if values['description_language']==FALLBACK_LANGUAGE:fallback_fields.append('description')
    if not _poster_path(details) and english_details and _poster_path(english_details):
        fallback_fields.append('poster')
    results=offers.get('results')
    regional=results.get(region) if isinstance(results,dict) else None
    available={}
    modes_returned=[]
    if isinstance(regional,dict):
        for mode in PROVIDER_AVAILABILITY_MODES:
            entries=regional.get(mode)
            if isinstance(entries,list):
                modes_returned.append(mode)
                names=sorted({
                    name.strip() for entry in entries
                    if isinstance(entry,dict)
                    and isinstance((name:=entry.get('provider_name')),str)
                    and name.strip()
                })
                if names:available[mode]=names
    return {
        'type':'film' if media_type=='movie' else 'serie',
        'tmdb_id':values['external_id'],
        'title':values['title'],
        'title_language':values['title_language'],
        'description_present':_valid_text(values.get('description')) is not None,
        'description_language':values.get('description_language'),
        'poster_present':_valid_text(values.get('cover_url')) is not None,
        'streaming':{
            'region':region,
            'region_entry_returned':isinstance(regional,dict),
            'modes_returned':modes_returned,
            'providers':available,
        },
        'english_fallback_used':english_details is not None,
        'english_fallback_fields':fallback_fields,
    }


def _trusted_regional_offers(offers,region):
    results=offers.get('results')
    if not isinstance(results,dict):return None
    regional=results.get(region)
    if not isinstance(regional,dict):return None
    link=_valid_text(regional.get('link'))
    if not link:return None
    parsed=urlparse(link)
    if parsed.scheme!='https' or (parsed.hostname or '') not in ['www.themoviedb.org','themoviedb.org']:
        raise ValueError('Untrusted availability URL')
    modes=[mode for mode in PROVIDER_AVAILABILITY_MODES if mode in regional]
    if not modes:return None
    for mode in modes:
        entries=regional[mode]
        if not isinstance(entries,list):return None
        for provider in entries:
            if not isinstance(provider,dict):return None
            provider_id=provider.get('provider_id')
            try:
                if isinstance(provider_id,bool) or int(provider_id)<=0:return None
            except (TypeError,ValueError):
                return None
            if not _valid_text(provider.get('provider_name')):return None
    return regional


def _sql_has_text(expression):
    return func.nullif(func.btrim(expression),'').is_not(None)


def _localized_upsert_fields(statement,field):
    incoming_value=getattr(statement.excluded,field)
    incoming_language=getattr(statement.excluded,f'{field}_language')
    current_value=getattr(Content,field)
    current_language=getattr(Content,f'{field}_language')
    incoming_valid=_sql_has_text(incoming_value)
    current_valid=_sql_has_text(current_value)
    preserve_current=and_(
        incoming_valid,
        current_valid,
        incoming_language==FALLBACK_LANGUAGE,
        current_language.is_distinct_from(FALLBACK_LANGUAGE),
    )
    value=case(
        (~incoming_valid,current_value),
        (~current_valid,incoming_value),
        (preserve_current,current_value),
        else_=incoming_value,
    )
    language=case(
        (~incoming_valid,current_language),
        (~current_valid,incoming_language),
        (preserve_current,current_language),
        else_=incoming_language,
    )
    return value,language


def _translation_status_expression(title,title_language,description,description_language):
    title_italian=and_(_sql_has_text(title),title_language==PRIMARY_LANGUAGE)
    description_italian=and_(_sql_has_text(description),description_language==PRIMARY_LANGUAGE)
    title_english=and_(_sql_has_text(title),title_language==FALLBACK_LANGUAGE)
    description_english=and_(_sql_has_text(description),description_language==FALLBACK_LANGUAGE)
    return case(
        (and_(title_italian,description_italian),'not_needed'),
        (or_(title_english,description_english),'pending'),
        else_='unknown',
    )


async def _discover_page(api,kind,rule,page,region,client):
    return await api.tmdb_get(
        f'discover/{kind}',
        {**rule,'language':PRIMARY_LANGUAGE,'region':region,'include_adult':'false','page':page},
        client,
    )


async def localized_details(api,kind,external,client,max_requests,counts):
    details=await api.tmdb_get(
        f'{kind}/{external}',
        {'language':PRIMARY_LANGUAGE,'append_to_response':'keywords'},
        client,
    )
    if not isinstance(details,dict) or str(details.get('id'))!=str(external):
        raise ValueError('TMDB identity mismatch')
    english_details=None
    if _needs_english_details(details,kind):
        if api.tmdb_requests+2>max_requests:
            raise IngestionLimit('request_limit',counts,api.tmdb_requests)
        english_details=await api.tmdb_get(
            f'{kind}/{external}',
            {'language':FALLBACK_LANGUAGE},
            client,
        )
        if not isinstance(english_details,dict) or str(english_details.get('id'))!=str(external):
            raise ValueError('TMDB fallback identity mismatch')
    return details,english_details


async def write_checkpoint(path,progress,lock):
    # Windows sync/indexing may briefly hold the destination. Retry only the
    # local atomic rename, never the provider request or committed DB write.
    async with lock:
        temporary=path.with_suffix(path.suffix+'.tmp')
        for attempt in range(5):
            try:
                temporary.write_text(json.dumps(progress),encoding='utf-8');temporary.replace(path);return
            except PermissionError:
                if attempt==4:raise CheckpointUnavailable('Checkpoint locked; committed records are preserved. Reconcile and resume.') from None
                await asyncio.sleep(min(1.6,0.1*2**attempt))


def strata(media_type):
    genres=[35,18,53,99,16,878,10749,28,12] if media_type=='movie' else [35,18,9648,99,16,10765,10759,80]
    periods=[('1900-01-01','1979-12-31'),('1980-01-01','1999-12-31'),('2000-01-01','2009-12-31'),('2010-01-01','2019-12-31'),('2020-01-01',date.today().isoformat())]
    languages=['en','it','fr','es','ja','ko','de','pt','hi']
    countries={'en':['US','GB','CA','AU'],'it':['IT'],'fr':['FR'],'es':['ES'],'ja':['JP'],'ko':['KR'],'de':['DE'],'pt':['BR'],'hi':['IN']}
    result=[]
    # Round-robin across periods, genres and languages; not just trending/popular.
    for n in range(max(len(genres),len(languages))):
        for period,dates in enumerate(periods):
            prefix='primary_release_date' if media_type=='movie' else 'first_air_date'
            language=languages[(n+period)%len(languages)]
            rule={'with_genres':str(genres[n%len(genres)]),'with_original_language':language,'with_origin_country':countries[language][period%len(countries[language])],
              prefix+'.gte':dates[0],prefix+'.lte':dates[1], 'sort_by':'popularity.desc' if n%2 else 'vote_average.desc','vote_count.gte':20}
            if (n+period)%3==0:rule['vote_count.lte']=1000
            if media_type=='movie' and (n+period)%3==1:rule['with_runtime.lte']=90
            if media_type=='movie' and (n+period)%3==2:rule['with_runtime.gte']=110
            result.append(rule)
    return result


def normalized(details,media_type,image_base,english_details=None,allow_partial=False):
    released=details.get('release_date' if media_type=='movie' else 'first_air_date')
    try:released=date.fromisoformat(released or '')
    except ValueError:return None
    if details.get('adult') is not False or released>date.today():return None
    key=_title_key(media_type)
    title,title_language=_select_localized_text(
        details.get(key),english_details.get(key) if english_details else None,
    )
    description,description_language=_select_localized_text(
        _valid_overview(details),_valid_overview(english_details) if english_details else None,
    )
    poster=_poster_path(details) or (_poster_path(english_details) if english_details else None)
    if not allow_partial and (not title or not poster):return None
    countries=details.get('origin_country') or [country.get('iso_3166_1') for country in details.get('production_countries',[])]
    return {'type':'movie' if media_type=='movie' else 'series','source':'tmdb','external_id':str(details['id']),
      'title':title,'original_title':details.get('original_title') or details.get('original_name'),'description':description,
      'title_language':title_language,'description_language':description_language,
      'translation_status':_translation_status(title_language,description_language),
      'cover_url':image_base+poster if poster else None,'banner_url':image_base+details['backdrop_path'] if details.get('backdrop_path') else None,
      'official_url':f'https://www.themoviedb.org/{media_type}/{details["id"]}', 'release_date':released,
      'original_language':details.get('original_language'),'country_code':next(iter(countries),None),
      'status':details.get('status'),'average_rating':details.get('vote_average'),'rating_count':details.get('vote_count'),
      'popularity_score':details.get('popularity'),'is_adult':False}


async def persist(db,details,offers,media_type,region,image_base,english_details=None):
    values=normalized(details,media_type,image_base,english_details,allow_partial=True)
    if not values:return 'discarded'
    aliases=['movie'] if media_type=='movie' else ['series','tv']
    existing=(await db.execute(select(Content.id,Content.type).where(
        Content.source=='tmdb',Content.type.in_(aliases),Content.external_id==values['external_id']
    ))).first()
    prior=existing.id if existing else None
    # Preserve existing TV storage alias and internal IDs.
    if prior:values['type']=existing.type
    elif not all(_valid_text(values.get(field)) for field in ('title','cover_url')):
        return 'discarded'
    statement=insert(Content).values(id=prior or uuid4(),**values)
    updates={key:func.coalesce(getattr(statement.excluded,key),getattr(Content,key)) for key in values if key not in ['type','source','external_id']}
    final_title,final_title_language=_localized_upsert_fields(statement,'title')
    final_description,final_description_language=_localized_upsert_fields(statement,'description')
    final_cover=func.coalesce(
        func.nullif(func.btrim(statement.excluded.cover_url),''),
        func.nullif(func.btrim(Content.cover_url),''),
    )
    updates['title']=final_title
    updates['title_language']=final_title_language
    updates['description']=final_description
    updates['description_language']=final_description_language
    updates['translation_status']=_translation_status_expression(
        final_title,final_title_language,final_description,final_description_language,
    )
    updates['cover_url']=func.coalesce(
        func.nullif(func.btrim(statement.excluded.cover_url),''),
        Content.cover_url,
    )
    updates['updated_at']=func.now()
    valid_record=and_(
        _sql_has_text(final_title),
        _sql_has_text(final_cover),
    )
    statement=statement.on_conflict_do_update(
        constraint='content_source_type_external_id_key',
        set_=updates,
        where=valid_record,
    ).returning(Content.id)
    content_id=(await db.execute(statement)).scalar_one_or_none()
    if content_id is None:return 'discarded'
    for model,link,column,entries in [(Genre,ContentGenre,'genre_id',details.get('genres',[])),(Tag,ContentTag,'tag_id',(details.get('keywords') or {}).get('keywords',(details.get('keywords') or {}).get('results',[])))]:
        names=sorted({entry.get('name','').strip()[:120] for entry in entries if entry.get('name','').strip()})
        if names:
            found=(await db.execute(select(model.id,model.name).where(model.name.in_(names)))).all()
            missing=set(names)-{row.name for row in found}
            if missing:
                stmt=insert(model).values([{'id':uuid4(),'name':name} for name in sorted(missing)]).on_conflict_do_nothing(index_elements=['name'])
                await db.execute(stmt)
                # A concurrent worker may have inserted the same name: read its actual ID.
                found=(await db.execute(select(model.id,model.name).where(model.name.in_(names)))).all()
            keys=[row.id for row in found]
            await db.execute(insert(link).values([{'content_id':content_id,column:key} for key in keys]).on_conflict_do_nothing())
    if media_type=='movie':
        runtime=details.get('runtime');runtime=runtime if isinstance(runtime,int) and 0<runtime<=1000 else None
        await db.execute(text('''INSERT INTO movie_details(content_id,runtime_minutes,tagline,imdb_id) VALUES(:id,:runtime,:tagline,:imdb)
          ON CONFLICT(content_id) DO UPDATE SET runtime_minutes=COALESCE(EXCLUDED.runtime_minutes,movie_details.runtime_minutes),
          tagline=COALESCE(NULLIF(EXCLUDED.tagline,''),movie_details.tagline),imdb_id=COALESCE(EXCLUDED.imdb_id,movie_details.imdb_id)'''),
          {'id':content_id,'runtime':runtime,'tagline':details.get('tagline'),'imdb':details.get('imdb_id')})
    else:
        times=[v for v in details.get('episode_run_time',[]) if isinstance(v,int) and 0<v<=500]
        runtime=max(times) if times else (details.get('last_episode_to_air') or {}).get('runtime')
        if not isinstance(runtime,int) or not 0<runtime<=500:runtime=None
        await db.execute(text('''INSERT INTO series_details(content_id,number_of_seasons,number_of_episodes,episode_runtime_minutes,in_production)
          VALUES(:id,:seasons,:episodes,:runtime,:production) ON CONFLICT(content_id) DO UPDATE SET
          number_of_seasons=COALESCE(EXCLUDED.number_of_seasons,series_details.number_of_seasons),
          number_of_episodes=COALESCE(EXCLUDED.number_of_episodes,series_details.number_of_episodes),
          episode_runtime_minutes=COALESCE(EXCLUDED.episode_runtime_minutes,series_details.episode_runtime_minutes),
          in_production=COALESCE(EXCLUDED.in_production,series_details.in_production)'''),
          {'id':content_id,'seasons':details.get('number_of_seasons'),'episodes':details.get('number_of_episodes'),'runtime':runtime,'production':details.get('in_production')})
    regional=_trusted_regional_offers(offers,region)
    if regional is not None:
        link=regional['link'].strip()
        await db.execute(text('DELETE FROM content_providers WHERE content_id=:id AND region_code=:region'),{'id':content_id,'region':region})
        supplied={int(p['provider_id']):p for mode in PROVIDER_AVAILABILITY_MODES for p in regional.get(mode,[])}
        if supplied:
            # Serialize only the final provider identity/write phase. Taxonomy reads
            # above never update shared existing rows or hold needless row locks.
            await db.execute(text('SELECT pg_advisory_xact_lock(731,104)'))
            records=(await db.execute(text('SELECT id,name,tmdb_id FROM providers WHERE tmdb_id=ANY(:ids) OR name=ANY(:names)'),
              {'ids':list(supplied),'names':[p['provider_name'] for p in supplied.values()]})).mappings().all()
            providers=[];identities={}
            for external,provider in supplied.items():
                exact=next((r for r in records if r['tmdb_id']==external),None)
                named=next((r for r in records if r['name']==provider['provider_name']),None)
                if named and named['tmdb_id'] not in (None,external):raise ValueError('Provider identity conflict')
                if exact and named and exact['id']!=named['id']:raise ValueError('Provider name conflict')
                record=exact or named;provider_id=record['id'] if record else uuid4();identities[external]=str(provider_id)
                providers.append({'id':str(provider_id),'name':provider['provider_name'],'tmdb_id':external,
                  'logo_url':image_base+provider['logo_path'] if provider.get('logo_path') else None})
            saved_offers=list({(identities[int(p['provider_id'])],mode) for mode in PROVIDER_AVAILABILITY_MODES for p in regional.get(mode,[])})
            await db.execute(text('''WITH saved AS (
              INSERT INTO providers(id,name,provider_type,logo_url,tmdb_id)
              SELECT x.id,x.name,'streaming',x.logo_url,x.tmdb_id FROM jsonb_to_recordset(CAST(:providers AS jsonb)) AS x(id uuid,name text,logo_url text,tmdb_id integer)
              ON CONFLICT(id) DO UPDATE SET name=EXCLUDED.name,tmdb_id=EXCLUDED.tmdb_id,logo_url=COALESCE(EXCLUDED.logo_url,providers.logo_url) RETURNING id)
              INSERT INTO content_providers(content_id,provider_id,availability_type,region_code,url,checked_at,data_source)
              SELECT :id,o.provider_id,o.mode,:region,:url,now(),'tmdb/justwatch'
              FROM jsonb_to_recordset(CAST(:offers AS jsonb)) AS o(provider_id uuid,mode text) JOIN saved ON saved.id=o.provider_id
              ON CONFLICT(content_id,provider_id,availability_type,region_code)
              DO UPDATE SET checked_at=EXCLUDED.checked_at,data_source=EXCLUDED.data_source,url=EXCLUDED.url'''),
              {'providers':json.dumps(providers),'offers':json.dumps([{'provider_id':p,'mode':m} for p,m in saved_offers]),'id':content_id,'region':region,'url':link})
    return 'updated' if prior else 'imported'


async def run(args):
    settings=get_settings();api=ExternalApiClient()
    api.tmdb_request_limit=args.max_requests
    signature={'language':args.language,'region':args.region,'movies':args.movies,'series':args.series}
    if args.plan:
        print(json.dumps({'mode':'plan','targets':signature,'strata':{kind:len(strata(kind)) for kind in ['movie','tv']},'request_limit':args.max_requests}));return
    if not (settings.tmdb_api_key or settings.tmdb_api_access_token):raise RuntimeError('TMDB credential missing: set it locally, never in chat')
    checkpoint=Path(args.checkpoint)
    progress=json.loads(checkpoint.read_text()) if args.resume and checkpoint.exists() else {'signature':signature,'done':[],'position':{'movie':0,'tv':0},'pages':{'movie':1,'tv':1}}
    if progress['signature']!=signature:raise ValueError('Checkpoint configuration differs; use a separate checkpoint file')
    counts={'imported':0,'updated':0,'discarded':0,'errors':0,'preview_eligible':0};done=set(progress['done']);in_flight=set();checkpoint_lock=asyncio.Lock()
    async with SessionLocal() as db,httpx.AsyncClient(timeout=15) as client:
        if args.apply and not await schema_ready(db):raise RuntimeError('Approved discovery migration required before ingestion')
        async def consume(kind,external):
            key=f'{kind}:{external}'
            if key in done or key in in_flight:return
            if sum(counts.values())+len(in_flight)>=args.max_records:raise IngestionLimit('record_limit',counts,api.tmdb_requests)
            if api.tmdb_requests+2>args.max_requests:raise IngestionLimit('request_limit',counts,api.tmdb_requests)
            if counts['errors']>=args.max_errors:raise IngestionLimit('error_limit',counts,api.tmdb_requests)
            in_flight.add(key)
            try:
                details,english_details=await localized_details(api,kind,external,client,args.max_requests,counts)
                offers=await api.tmdb_get(f'{kind}/{external}/watch/providers',{},client)
                if not isinstance(offers,dict) or str(offers.get('id'))!=str(external):raise ValueError('TMDB identity mismatch')
                if args.apply:
                    async with SessionLocal() as record_db:
                        result=await persist(record_db,details,offers,kind,args.region,settings.tmdb_image_base_url,english_details)
                        await record_db.commit()
                else:
                    preview_values=normalized(details,kind,settings.tmdb_image_base_url,english_details)
                    result='preview_eligible' if preview_values else 'discarded'
                    if preview_values:
                        print(json.dumps({
                            'preview_item':_preview_entry(preview_values,kind,details,english_details,offers,args.region)
                        },ensure_ascii=False),flush=True)
                counts[result]+=1;done.add(key)
                progress['done']=sorted(done)
                progress['last_run_results']=dict(counts)
                if args.apply:
                    await write_checkpoint(checkpoint,progress,checkpoint_lock)
            except (RuntimeError,ValueError,KeyError,SQLAlchemyError):
                counts['errors']+=1
                if counts['errors']>=args.max_errors:
                    print(json.dumps({'results':counts,'requests':api.tmdb_requests}),flush=True)
                    raise RuntimeError('TMDB bounded error limit reached') from None
            finally:
                in_flight.discard(key)
            if sum(counts.values())%args.batch_size==0:print(json.dumps({'progress':counts,'requests':api.tmdb_requests}),flush=True)
        async def consume_many(kind,identifiers):
            identifiers=list(dict.fromkeys(identifiers))
            for start in range(0,len(identifiers),args.workers):
                results=await asyncio.gather(*(consume(kind,value) for value in identifiers[start:start+args.workers]),return_exceptions=True)
                # Settle every in-flight transaction before stopping the batch.
                for result in results:
                    if isinstance(result,BaseException):raise result
        for kind,target in [('movie',args.movies),('tv',args.series)]:
            preview_start=sum(counts.values())
            aliases=['movie'] if kind=='movie' else ['series','tv']
            if args.apply:
                existing=(await db.scalars(select(Content.external_id).where(Content.source=='tmdb',Content.type.in_(aliases)))).all()
                await consume_many(kind,existing)
            rules=strata(kind)
            for attempt in range(args.max_pages):
                current=await db.scalar(select(func.count()).select_from(Content).where(Content.source=='tmdb',Content.type.in_(aliases),Content.is_adult.is_(False),Content.cover_url.is_not(None),Content.description!='',Content.release_date<=date.today())) if args.apply else 0
                if args.apply and current>=target:break
                index=progress['position'][kind]%len(rules);page=progress['pages'][kind]
                if api.tmdb_requests>=args.max_requests:raise IngestionLimit('request_limit',counts,api.tmdb_requests)
                data=await _discover_page(api,kind,rules[index],page,args.region,client)
                identifiers=[item['id'] for item in data.get('results',[])]
                if not args.apply:identifiers=identifiers[:max(0,args.preview_limit-(sum(counts.values())-preview_start))]
                await consume_many(kind,identifiers)
                progress['position'][kind]+=1
                if progress['position'][kind]%len(rules)==0:progress['pages'][kind]+=1
                if not args.apply and sum(counts.values())-preview_start>=args.preview_limit:break
        print(json.dumps({'mode':'apply' if args.apply else 'preview','results':counts,'requests':api.tmdb_requests,'configuration':signature,'attribution':'TMDB; availability powered by JustWatch'}))
    await dispose_engine()


def arguments():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--apply',action='store_true');p.add_argument('--plan',action='store_true');p.add_argument('--resume',action='store_true')
    p.add_argument('--movies',type=int,default=1000);p.add_argument('--series',type=int,default=500)
    p.add_argument('--preview-limit',type=int,default=10);p.add_argument('--max-pages',type=int,default=400)
    p.add_argument('--max-requests',type=int,default=6000);p.add_argument('--max-errors',type=int,default=8);p.add_argument('--batch-size',type=int,default=10)
    p.add_argument('--max-records',type=int,default=40)
    p.add_argument('--workers',type=int,default=1,choices=range(1,5))
    p.add_argument('--language',default=get_settings().discovery_language,
                   help='Compatibility option (ignored); discovery always uses it-IT, with en-US fallback.')
    p.add_argument('--region',default=get_settings().discovery_region)
    p.add_argument('--checkpoint',default='gaas-tmdb-checkpoint.json')
    args=p.parse_args()
    if not(1<=args.movies<=5000 and 1<=args.series<=5000 and 1<=args.batch_size<=50 and 1<=args.max_requests<=15000 and 1<=args.max_pages<=1000 and 1<=args.max_errors<=50 and 1<=args.preview_limit<=40 and 1<=args.max_records<=10000):p.error('Limits out of bounds')
    if not(len(args.region)==2 and args.region.isalpha() and len(args.language)<=10):p.error('Invalid territory/language')
    return args


if __name__=='__main__':
    try:asyncio.run(run(arguments()))
    except IngestionLimit as limit:
        print(json.dumps(limit.report))
    except (RuntimeError,ValueError,CheckpointUnavailable) as error:
        print(json.dumps({'status':'stopped','reason':str(error)}));raise SystemExit(1)
