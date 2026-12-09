"""Bounded public-catalog retrieval. No generated SQL, ingestion or private history."""
import re
from sqlalchemy import text
from app.discovery.catalog import catalog_cards,CATALOG_SELECT,serialize_rows
from app.discovery.contracts import DiscoveryIntent
from app.discovery.timing import span
from app.config.beta import storage_types
from app.services.external_clients import ExternalApiClient

def facts(card):
    fields=['id','title','content_type','release_year','genres','description','runtime_minutes','episode_runtime_minutes','language','availability','audience_rating','audience_rating_source']
    result={k:card.get(k) for k in fields};result['description']=(result['description'] or '')[:450]
    result['availability']=[{k:o.get(k) for k in ['name','mode','region','checked_at','source']} for o in (result['availability'] or [])[:5]]
    return dict(result,source='catalogo locale',proposable=True)

async def titles(db,query,mention=False,year=None,category=None):
    normalized=' '.join(re.findall(r'\w+',query.casefold()))[:2000]
    sql="""SELECT id FROM content WHERE type IN ('movie','tv','series') AND is_adult=false AND (
      lower(title)=:exact OR lower(original_title)=:exact OR """
    if mention:
        sql+="""(length(title)>=4 AND position(' '||regexp_replace(lower(title),'[^[:alnum:]]+',' ','g')||' ' in ' '||:normalized||' ')>0)
          OR (length(original_title)>=4 AND position(' '||regexp_replace(lower(original_title),'[^[:alnum:]]+',' ','g')||' ' in ' '||:normalized||' ')>0))"""
    else:sql+="(title ILIKE :pattern OR original_title ILIKE :pattern))"
    sql+=" AND (CAST(:year AS integer) IS NULL OR extract(year FROM release_date)=:year) AND type=ANY(:lookup_types) ORDER BY CASE WHEN lower(title)=:exact OR lower(original_title)=:exact THEN 0 ELSE 1 END, rating_count DESC NULLS LAST,id LIMIT 6"
    # Wildcards are literals. All search terms remain bound parameters.
    escaped=query.replace('\\','\\\\').replace('%','\\%').replace('_','\\_')
    rows=(await db.execute(text(CATALOG_SELECT+' WHERE c.id IN ('+sql+') ORDER BY c.id'),{'exact':query.casefold().strip(),'normalized':normalized,'pattern':'%'+escaped+'%','year':year,'lookup_types':list(storage_types(category)) if category else ['movie','tv','series']})).mappings().all()
    return [facts(card) for _,card in serialize_rows(rows)]

def genre_aliases(values):
    from app.discovery.genres import GROUPS,genre_keys
    keys=set().union(*(genre_keys(v) for v in values)) if values else set()
    names={v.casefold() for v in values}
    for group in GROUPS:
        if any(genre_keys(name)&keys for name in group):names.update(group)
    for name in ['Sci-Fi & Fantasy','Action & Adventure']:
        if genre_keys(name)&keys:names.add(name.casefold())
    return list(names)

async def candidates(db,query,intent,limit=8,user_id=None):
    from app.config.settings import get_settings
    if user_id:
        from app.discovery.store import preferences,effective_intent
        intent=effective_intent(intent,await preferences(db,user_id))
    tokens=[t for t in re.findall(r'[a-zà-ÿ0-9]+',query.casefold()) if len(t)>3][:16]
    terms=' | '.join(tokens) or 'film';settings=get_settings()
    from app.discovery.store import capabilities
    from app.discovery.eligibility import proposable_sql
    allowed=proposable_sql((await capabilities(db))['guided_ready'])
    sql="""SELECT c.id FROM content c LEFT JOIN movie_details m ON m.content_id=c.id LEFT JOIN series_details s ON s.content_id=c.id
      WHERE c.type=ANY(:types) AND c.is_adult=false AND c.cover_url IS NOT NULL AND c.release_date<=CURRENT_DATE
      AND (CAST(:minutes AS integer) IS NULL OR CASE WHEN c.type='movie' THEN m.runtime_minutes ELSE s.episode_runtime_minutes END<=:minutes)
      AND (CAST(:min_year AS integer) IS NULL OR extract(year FROM c.release_date)>=:min_year)
      AND (CAST(:max_year AS integer) IS NULL OR extract(year FROM c.release_date)<=:max_year)
      AND (CAST(:min_public_rating AS float) IS NULL OR (c.source='tmdb' AND c.rating_count>0 AND c.average_rating BETWEEN :min_public_rating AND 10))
      AND (cardinality(CAST(:languages AS text[]))=0 OR c.original_language=ANY(:languages))
      AND (cardinality(CAST(:genres AS text[]))=0 OR EXISTS(SELECT 1 FROM content_genres cg JOIN genres g ON g.id=cg.genre_id WHERE cg.content_id=c.id AND lower(g.name)=ANY(:genres)))
      AND NOT EXISTS(SELECT 1 FROM content_genres cg JOIN genres g ON g.id=cg.genre_id WHERE cg.content_id=c.id AND lower(g.name)=ANY(:excluded_genres))
      AND NOT(c.id=ANY(CAST(:excluded_ids AS uuid[])))
      AND (NOT :platform_required OR EXISTS(SELECT 1 FROM content_providers cp WHERE cp.content_id=c.id AND cp.provider_id=ANY(CAST(:providers AS uuid[])) AND cp.region_code=:region AND cp.availability_type=ANY(:modes) AND cp.data_source='tmdb/justwatch' AND cp.checked_at<=now() AND cp.checked_at>=now()-CAST(:age AS integer)*interval '1 day'))
      AND (CAST(:user AS uuid) IS NULL OR ("""+allowed+"""))
      ORDER BY ts_rank(to_tsvector('simple',concat_ws(' ',c.title,c.original_title,c.description,(SELECT string_agg(g.name,' ') FROM content_genres cg JOIN genres g ON g.id=cg.genre_id WHERE cg.content_id=c.id))),to_tsquery('simple',:terms)) DESC,c.rating_count DESC NULLS LAST,c.id LIMIT :limit"""
    params={'types':list(storage_types(intent.category)),'minutes':intent.max_minutes,'terms':terms,'limit':limit,'min_year':intent.min_year,'max_year':intent.max_year,'languages':intent.languages,'genres':genre_aliases(intent.genres),'excluded_genres':genre_aliases(intent.exclude_genres),'excluded_ids':[*intent.excluded_content_ids,*intent.rejected_proposal_ids],'platform_required':intent.platform_required,'providers':intent.platform_ids,'region':settings.discovery_region,'modes':intent.availability_modes,'age':settings.discovery_availability_max_days,'user':user_id}
    params['min_public_rating']=intent.min_public_rating
    sql=CATALOG_SELECT+sql[sql.index('      WHERE'):]
    rows=(await db.execute(text(sql),params)).mappings().all()
    return [facts(card) for _,card in serialize_rows(rows)]

async def initial_context(db,message,intent,user_id=None,vocab=None):
    with span('search'):
        refs=await titles(db,message,mention=True)
        # Search is global, independent of this account's delivered page/snapshot.
        current=DiscoveryIntent.model_validate(intent)
        if re.search(r'\bfilm\b',message,re.I):current.category='movie'
        elif re.search(r'\bserie\b',message,re.I):current.category='tv'
        from app.discovery.genres import matching_name,genre_keys,GROUPS
        mentions=[]
        for group in GROUPS:
            if any(re.search(r'\b'+re.escape(name)+r'\b',message,re.I) for name in group):
                name=next((matching_name(v,(vocab or {}).get('genres',[])) for v in sorted(group) if matching_name(v,(vocab or {}).get('genres',[]))),None)
                if name:mentions.append(name)
        if mentions:current.genres=mentions
        for word,code in {'coreano':'ko','coreana':'ko','giapponese':'ja','italiano':'it','francese':'fr','tedesco':'de'}.items():
            if word in message.casefold():current.languages=[code]
        found=await candidates(db,message,current,user_id=user_id)
    return {'scope':'intero catalogo locale','references':refs,'candidates':found,'ambiguous_reference':len(refs)>1}

async def execute_lookup(db,request,user_id=None,before_external=None):
    with span('search'):
        if request.action=='candidates':
            intent=request.intent or DiscoveryIntent()
            return {'scope':'intero catalogo locale','candidates':await candidates(db,request.query,intent,user_id=user_id),'references':[]}
        refs=await titles(db,request.query,year=request.year,category=request.category)
        if refs:return {'references':refs,'ambiguous_reference':len(refs)>1,'source':'catalogo locale'}
        if before_external:await before_external()
        client=ExternalApiClient();client.tmdb_request_limit=3
        try:
            results=(await client.tmdb_get('search/'+(request.category or 'multi'),{'query':request.query,'language':'it-IT','include_adult':'false','page':1})).get('results',[])
            if request.category:
                results=[dict(r,media_type=request.category) for r in results]
            if request.year:
                results=[r for r in results if (r.get('release_date') or r.get('first_air_date') or '')[:4]==str(request.year)]
            results=[r for r in results if r.get('media_type') in ('movie','tv') and not r.get('adult')][:5]
            exact=[r for r in results if request.query.casefold().strip() in {(r.get(k) or '').casefold() for k in ['title','name','original_title','original_name']}]
            matches=exact or results
            if len(matches)!=1:
                return {'references':[{'title':r.get('title') or r.get('name'),'year':(r.get('release_date') or r.get('first_air_date') or '')[:4],'source':'TMDB','proposable':False} for r in matches], 'ambiguous_reference':len(matches)>1}
            r=matches[0];kind=r['media_type'];identifier=int(r['id'])
            detail=await client.tmdb_get(f'{kind}/{identifier}',{'language':'it-IT'})
            times=detail.get('episode_run_time') or []
            return {'references':[{'title':detail.get('title') or detail.get('name'),'content_type':kind,'release_year':(detail.get('release_date') or detail.get('first_air_date') or '')[:4],'description':(detail.get('overview') or '')[:600],
              'genres':[g['name'] for g in detail.get('genres',[])],'runtime_minutes':detail.get('runtime'),
              'episode_runtime_minutes':max(times) if times else (detail.get('last_episode_to_air') or {}).get('runtime'),
              'source':'TMDB: riferimento esterno, non importato','proposable':False,'availability':[],'availability_status':'non verificata'}], 'ambiguous_reference':False}
        except (RuntimeError,ValueError,KeyError):
            return {'references':[],'reference_status':'non reperibile o servizio non disponibile; non inventare metadati'}
