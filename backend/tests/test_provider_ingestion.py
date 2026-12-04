import unittest
from unittest.mock import patch,AsyncMock
from types import SimpleNamespace
import httpx
from app.services.external_clients import ExternalApiClient, TMDBHTTPError
from app.ingestion.tmdb_catalog import (
    _discover_page,
    _effective_text_language,
    _preview_entry,
    arguments,
    localized_details,
    normalized,
    persist,
    strata,
)


class FakeTMDB:
    def __init__(self,responses):
        self.responses=list(responses)
        self.calls=[]
        self.tmdb_requests=0

    async def tmdb_get(self,path,params,client):
        self.calls.append((path,params))
        self.tmdb_requests+=1
        response=self.responses.pop(0)
        if isinstance(response,Exception):raise response
        return response


class RecordingPersistDB:
    def __init__(self):
        from uuid import uuid4
        self.content_id=uuid4()
        self.calls=[]

    async def execute(self,statement,*args,**kwargs):
        params=args[0] if args else kwargs
        self.calls.append((statement,params))
        if getattr(statement,'is_select',False):
            return SimpleNamespace(first=lambda:None)
        if getattr(statement,'is_insert',False) and getattr(getattr(statement,'table',None),'name',None)=='content':
            return SimpleNamespace(scalar_one_or_none=lambda:self.content_id)
        return SimpleNamespace()


def localized_movie(**overrides):
    return {
        'id':11,'adult':False,'title':'Titolo italiano','overview':'Descrizione italiana',
        'poster_path':'/it.jpg','release_date':'2000-01-01','original_language':'ja',
        **overrides,
    }


class ProviderTests(unittest.IsolatedAsyncioTestCase):
    async def test_effective_text_language_classifies_distinctive_and_combined_markers(self):
        cases = {
            'Nuovo titolo': 'it-IT',
            'Nuova descrizione': 'it-IT',
            'Titolo candidato': 'it-IT',
            'English refresh': 'en-US',
            'Il Postino': 'it-IT',
            'The Room': 'en-US',
            'New title': 'en-US',
            'In the Room': 'en-US',
            'La vita è bella': 'it-IT',
        }
        for value, expected in cases.items():
            with self.subTest(value=value):
                self.assertEqual(_effective_text_language(value), expected)

    async def test_effective_text_language_leaves_ambiguous_mixed_and_non_latin_text_unclassified(self):
        cases = (
            'The Vita',
            'Il Room',
            'New titolo',
            'Aurora',
            'Daru',
            'Kanojo',
            'in',
            'a',
            'la casa',
            'serie',
            'series',
            'The',
            'Il',
            'Nuovo',
            '猫の部屋',
            'She 猫',
        )
        for value in cases:
            with self.subTest(value=value):
                self.assertIsNone(_effective_text_language(value))

    async def test_checkpoint_recovers_a_transient_windows_lock_without_repeating_a_record(self):
        import asyncio,json,tempfile
        from pathlib import Path
        from app.ingestion.tmdb_catalog import write_checkpoint,CheckpointUnavailable
        with tempfile.TemporaryDirectory() as directory:
            target=Path(directory)/'checkpoint.json';target.write_text('{"done":[]}')
            original=Path.replace;calls=[]
            def replace(path,destination):
                calls.append(path)
                if len(calls)==1:raise PermissionError('TEST_ONLY_LOCK')
                return original(path,destination)
            with patch.object(Path,'replace',replace),patch('app.ingestion.tmdb_catalog.asyncio.sleep',new=AsyncMock()):
                await write_checkpoint(target,{'done':['movie:1']},asyncio.Lock())
            self.assertEqual(json.loads(target.read_text())['done'],['movie:1']);self.assertEqual(len(calls),2)
            with patch.object(Path,'replace',side_effect=PermissionError('TEST_ONLY_LOCK')),patch('app.ingestion.tmdb_catalog.asyncio.sleep',new=AsyncMock()):
                with self.assertRaises(CheckpointUnavailable):await write_checkpoint(target,{'done':['movie:2']},asyncio.Lock())
            self.assertEqual(json.loads(target.read_text())['done'],['movie:1'])

    async def test_parallel_reads_obey_one_global_request_budget(self):
        import asyncio
        api=ExternalApiClient();api.settings=SimpleNamespace(tmdb_api_key='TEST_ONLY',tmdb_base_url='https://api.themoviedb.org/3');api.tmdb_request_limit=2
        calls=[]
        def handler(request):
            calls.append(request);return httpx.Response(200,json={'id':11})
        with patch('app.services.external_clients.asyncio.sleep',new=AsyncMock()):
            async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as client:
                results=await asyncio.gather(*(api.tmdb_get('movie/11',{},client) for _ in range(4)),return_exceptions=True)
        self.assertEqual(len(calls),2);self.assertEqual(api.tmdb_requests,2)
        self.assertEqual(sum(isinstance(r,RuntimeError) for r in results),2)

    async def test_read_token_is_used_only_in_authorization_header(self):
        api=ExternalApiClient();api.settings=SimpleNamespace(tmdb_api_key='TEST_ONLY_KEY',tmdb_api_access_token='TEST_ONLY_TOKEN',tmdb_base_url='https://api.themoviedb.org/3')
        calls=[]
        def handler(request):
            calls.append(request)
            return httpx.Response(200,json={'id':11})
        async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as client:
            self.assertEqual(await api.tmdb_get('movie/11',{},client),{'id':11})
        self.assertEqual(calls[0].headers['Authorization'],'Bearer TEST_ONLY_TOKEN')
        self.assertNotIn('api_key',calls[0].url.params)
        self.assertNotIn('TEST_ONLY_TOKEN',str(calls[0].url))

    async def test_rate_limit_is_bounded_and_secrets_are_not_in_errors(self):
        api=ExternalApiClient();api.settings=SimpleNamespace(tmdb_api_key='TEST_ONLY_PRIVATE_KEY',tmdb_base_url='https://api.themoviedb.org/3')
        calls=[]
        def handler(request):
            calls.append(request)
            return httpx.Response(429 if len(calls)<3 else 200,json={'results':[]},headers={'Retry-After':'0'})
        with patch('app.services.external_clients.asyncio.sleep',new=AsyncMock()):
            async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as client:
                result=await api.tmdb_get('discover/movie',{},client)
        self.assertEqual(result,{'results':[]});self.assertEqual(len(calls),3)
        async with httpx.AsyncClient(transport=httpx.MockTransport(lambda r:httpx.Response(401))) as client:
            with self.assertRaises(RuntimeError) as error:await api.tmdb_get('discover/movie',{},client)
        self.assertNotIn('TEST_ONLY_PRIVATE_KEY',str(error.exception));self.assertNotIn('https:',str(error.exception))

    async def test_tmdb_404_and_authentication_errors_keep_their_http_status(self):
        for status_code in (404, 401, 403):
            with self.subTest(status_code=status_code):
                api = ExternalApiClient()
                api.settings = SimpleNamespace(
                    tmdb_api_key="TEST_ONLY_KEY",
                    tmdb_api_access_token=None,
                    tmdb_base_url="https://api.themoviedb.org/3",
                )
                calls = []

                def handler(request):
                    calls.append(request)
                    return httpx.Response(status_code)

                with patch("app.services.external_clients.asyncio.sleep", new=AsyncMock()):
                    async with httpx.AsyncClient(
                        transport=httpx.MockTransport(handler)
                    ) as client:
                        with self.assertRaises(TMDBHTTPError) as raised:
                            await api.tmdb_get("tv/17887", {"language": "it-IT"}, client)

                self.assertEqual(raised.exception.status_code, status_code)
                self.assertEqual(len(calls), 1)

    async def test_tmdb_429_and_5xx_retry_three_times_then_keep_status(self):
        for status_code in (429, 503):
            with self.subTest(status_code=status_code):
                api = ExternalApiClient()
                api.settings = SimpleNamespace(
                    tmdb_api_key="TEST_ONLY_KEY",
                    tmdb_api_access_token=None,
                    tmdb_base_url="https://api.themoviedb.org/3",
                )
                calls = []

                def handler(request):
                    calls.append(request)
                    return httpx.Response(status_code, headers={"Retry-After": "0"})

                with patch("app.services.external_clients.asyncio.sleep", new=AsyncMock()):
                    async with httpx.AsyncClient(
                        transport=httpx.MockTransport(handler)
                    ) as client:
                        with self.assertRaises(TMDBHTTPError) as raised:
                            await api.tmdb_get("tv/17887", {"language": "it-IT"}, client)

                self.assertEqual(raised.exception.status_code, status_code)
                self.assertTrue(raised.exception.unavailable)
                self.assertEqual(len(calls), 3)

    async def test_tmdb_timeout_retries_three_times_before_network_error(self):
        api = ExternalApiClient()
        api.settings = SimpleNamespace(
            tmdb_api_key="TEST_ONLY_KEY",
            tmdb_api_access_token=None,
            tmdb_base_url="https://api.themoviedb.org/3",
        )
        calls = []

        def handler(request):
            calls.append(request)
            raise httpx.ReadTimeout("TEST_ONLY_TIMEOUT", request=request)

        with patch("app.services.external_clients.asyncio.sleep", new=AsyncMock()):
            async with httpx.AsyncClient(
                transport=httpx.MockTransport(handler)
            ) as client:
                with self.assertRaises(RuntimeError) as raised:
                    await api.tmdb_get("tv/17887", {"language": "it-IT"}, client)

        self.assertNotIsInstance(raised.exception, TMDBHTTPError)
        self.assertEqual(len(calls), 3)
        self.assertEqual(api.tmdb_requests, 3)

    async def test_diversity_plan_and_quality_filters(self):
        rules=strata('movie')
        self.assertGreater(len({r['with_original_language'] for r in rules}),5)
        self.assertGreater(len({r['with_genres'] for r in rules}),5)
        self.assertGreater(len({r['primary_release_date.gte'] for r in rules}),4)
        base={'id':1,'title':'TEST ONLY','adult':False,'overview':'Synthetic isolated fixture','poster_path':'/test.jpg','release_date':'2000-01-01'}
        self.assertIsNotNone(normalized(base,'movie','https://image.tmdb.org/t/p/w500'))
        self.assertIsNotNone(normalized({**base,'overview':''},'movie','https://image.tmdb.org/t/p/w500'))
        for delta in [{'adult':True},{'adult':None},{'poster_path':None},{'release_date':'2099-01-01'}]:
            self.assertIsNone(normalized({**base,**delta},'movie','https://image.tmdb.org/t/p/w500'))

    async def test_missing_description_does_not_discard_record(self):
        from app.ingestion.tmdb_catalog import PRIMARY_LANGUAGE
        details=localized_movie(overview='')
        result=normalized(details,'movie','https://image.tmdb.org/t/p/w500')
        self.assertIsNotNone(result)
        self.assertIsNone(result['description'])
        self.assertIsNone(result['description_language'])

        db=RecordingPersistDB()
        persisted=await persist(db,details,{'results':{}},'movie','IT','https://image.tmdb.org/t/p/w500')
        content_insert=next(
            statement for statement,_ in db.calls
            if getattr(statement,'is_insert',False)
            and getattr(getattr(statement,'table',None),'name',None)=='content'
        )
        self.assertEqual(persisted,'imported')
        self.assertIsNone(content_insert.compile().params.get('description'))
        self.assertEqual(result['title_language'],PRIMARY_LANGUAGE)

    async def test_fallback_is_fetched_only_for_missing_text_or_poster(self):
        complete=localized_movie()
        complete_api=FakeTMDB([complete])
        details,english=await localized_details(
            complete_api,'movie',11,None,10,{'errors':0}
        )
        self.assertIs(details,complete)
        self.assertIsNone(english)
        self.assertEqual(len(complete_api.calls),1)
        self.assertEqual(complete_api.calls[0][1]['language'],'it-IT')
        self.assertEqual(complete_api.calls[0][1]['append_to_response'],'keywords')

        missing_poster=localized_movie(poster_path='   ')
        english_details=localized_movie(title='English title',overview='English overview',poster_path='/en.jpg')
        poster_api=FakeTMDB([missing_poster,english_details])
        _,english=await localized_details(
            poster_api,'movie',11,None,10,{'errors':0}
        )
        result=normalized(missing_poster,'movie','https://image.tmdb.org/t/p/w500',english)
        self.assertIs(english,english_details)
        self.assertEqual([call[1]['language'] for call in poster_api.calls],['it-IT','en-US'])
        self.assertEqual(result['cover_url'],'https://image.tmdb.org/t/p/w500/en.jpg')

    async def test_series_237020_uses_verified_english_title_and_keeps_missing_description(self):
        italian={
            'id':237020,'adult':False,'name':'非拉丁原名','original_name':'非拉丁原名',
            'overview':'','poster_path':'/tv.jpg','first_air_date':'2020-01-01',
            'original_language':'zh',
        }
        english={
            'id':237020,'name':'Lecture Room','overview':'','poster_path':'/tv.jpg',
        }
        api=FakeTMDB([italian,english])
        details,english_details=await localized_details(api,'tv',237020,None,10,{'errors':0})

        result=normalized(details,'tv','https://image.tmdb.org/t/p/w500',english_details)

        self.assertEqual([call[1]['language'] for call in api.calls],['it-IT','en-US'])
        self.assertEqual(result['title'],'Lecture Room')
        self.assertEqual(result['title_language'],'en-US')
        self.assertIsNone(result['description'])
        self.assertIsNone(result['description_language'])
        self.assertEqual(result['original_language'],'zh')

    async def test_series_67534_keeps_italian_overview_and_english_title_separately(self):
        italian={
            'id':67534,'adult':False,'name':'She and Her Cat: Everything Flows',
            'original_name':'彼女と彼女の猫 -Everything Flows-',
            'overview':'Questa miniserie racconta il rapporto tra una giovane donna e il suo gatto.',
            'poster_path':'/tv.jpg','first_air_date':'2016-01-01','original_language':'ja',
        }
        english={
            'id':67534,'name':'She and Her Cat: Everything Flows',
            'overview':'The simple series follows her as she changes.',
            'poster_path':'/tv.jpg',
        }
        api=FakeTMDB([italian,english])
        details,english_details=await localized_details(api,'tv',67534,None,10,{'errors':0})

        result=normalized(details,'tv','https://image.tmdb.org/t/p/w500',english_details)

        self.assertEqual([call[1]['language'] for call in api.calls],['it-IT','en-US'])
        self.assertEqual(result['title'],'She and Her Cat: Everything Flows')
        self.assertEqual(result['title_language'],'en-US')
        self.assertEqual(result['description'],italian['overview'])
        self.assertEqual(result['description_language'],'it-IT')

    async def test_unverified_latin_text_is_preserved_with_unknown_language(self):
        details=localized_movie(title='Xylophone',overview='Virelia')
        english=localized_movie(title='Qzvname',overview='Lunara')

        result=normalized(details,'movie','https://image.tmdb.org/t/p/w500',english)

        self.assertEqual(result['title'],'Xylophone')
        self.assertIsNone(result['title_language'])
        self.assertEqual(result['description'],'Virelia')
        self.assertIsNone(result['description_language'])

    async def test_title_and_overview_fallback_independently_and_keep_original_language(self):
        italian=localized_movie(overview='   ')
        english=localized_movie(title='English title',overview='English overview',poster_path='/en.jpg',
                                original_language='en')
        api=FakeTMDB([italian,english])
        details,english_details=await localized_details(api,'movie',11,None,10,{'errors':0})

        result=normalized(details,'movie','https://image.tmdb.org/t/p/w500',english_details)

        self.assertEqual(result['title'],'Titolo italiano')
        self.assertEqual(result['title_language'],'it-IT')
        self.assertEqual(result['description'],'English overview')
        self.assertEqual(result['description_language'],'en-US')
        self.assertEqual(result['translation_status'],'pending')
        self.assertEqual(result['original_language'],'ja')
        self.assertEqual(result['cover_url'],'https://image.tmdb.org/t/p/w500/it.jpg')

    async def test_title_can_fall_back_to_english_while_overview_stays_italian(self):
        italian=localized_movie(title=' \t',overview='Descrizione italiana')
        english=localized_movie(title='English title',overview='English overview')

        result=normalized(italian,'movie','https://image.tmdb.org/t/p/w500',english)

        self.assertEqual(result['title'],'English title')
        self.assertEqual(result['title_language'],'en-US')
        self.assertEqual(result['description'],'Descrizione italiana')
        self.assertEqual(result['description_language'],'it-IT')
        self.assertEqual(result['translation_status'],'pending')

    async def test_series_normalization_uses_tv_fields_and_english_overview_fallback(self):
        italian={
            'id':11,'adult':False,'name':'Serie italiana','original_name':'Original series',
            'overview':'','poster_path':'/it.jpg','first_air_date':'2000-01-01','original_language':'ja',
        }
        english={'name':'English series','overview':'English overview','poster_path':'/en.jpg'}
        result=normalized(italian,'tv','https://image.tmdb.org/t/p/w500',english)

        self.assertEqual(result['title'],'Serie italiana')
        self.assertEqual(result['original_title'],'Original series')
        self.assertEqual(result['description'],'English overview')
        self.assertEqual(result['title_language'],'it-IT')
        self.assertEqual(result['description_language'],'en-US')
        self.assertEqual(result['original_language'],'ja')

    async def test_preview_entry_reports_selected_text_poster_fallback_and_italian_streaming(self):
        from app.ingestion.tmdb_catalog import FALLBACK_LANGUAGE, PRIMARY_LANGUAGE
        italian=localized_movie(overview='  ',poster_path='')
        english=localized_movie(title='English title',overview='English overview',poster_path='/en.jpg')
        values=normalized(italian,'movie','https://image.tmdb.org/t/p/w500',english)
        offers={'results':{'IT':{
            'link':'https://www.themoviedb.org/movie/11/watch',
            'flatrate':[{'provider_id':8,'provider_name':'Test Stream'}],
        }}}

        entry=_preview_entry(values,'movie',italian,english,offers,'IT')

        self.assertEqual(entry['type'],'film')
        self.assertEqual(entry['tmdb_id'],'11')
        self.assertEqual(entry['title'],'Titolo italiano')
        self.assertEqual(entry['title_language'],PRIMARY_LANGUAGE)
        self.assertTrue(entry['description_present'])
        self.assertEqual(entry['description_language'],FALLBACK_LANGUAGE)
        self.assertTrue(entry['poster_present'])
        self.assertTrue(entry['streaming']['region_entry_returned'])
        self.assertEqual(entry['streaming']['modes_returned'],['flatrate'])
        self.assertEqual(entry['streaming']['providers'],{'flatrate':['Test Stream']})
        self.assertTrue(entry['english_fallback_used'])
        self.assertEqual(entry['english_fallback_fields'],['description','poster'])

    async def test_persist_preserves_regional_offers_without_reliable_region_payload(self):
        from app.ingestion.tmdb_catalog import _trusted_regional_offers
        cases=[
            {'results':{}},
            {'results':{'IT':{'flatrate':[]}}},
            {'results':{'IT':{'link':'https://www.themoviedb.org/movie/11/watch','flatrate':{}}}},
        ]
        for offers in cases:
            with self.subTest(offers=offers):
                db=RecordingPersistDB()
                result=await persist(
                    db,localized_movie(),offers,'movie','IT','https://image.tmdb.org/t/p/w500'
                )
                self.assertEqual(result,'imported')
                self.assertIsNone(_trusted_regional_offers(offers,'IT'))
                self.assertFalse(any(
                    'DELETE FROM content_providers' in str(statement)
                    for statement,_ in db.calls
                ))

    async def test_persist_refreshes_region_when_tmdb_returns_explicit_empty_availability(self):
        db=RecordingPersistDB()
        offers={'results':{'IT':{
            'link':'https://www.themoviedb.org/movie/11/watch',
            'flatrate':[],
        }}}

        result=await persist(db,localized_movie(),offers,'movie','IT','https://image.tmdb.org/t/p/w500')

        self.assertEqual(result,'imported')
        self.assertEqual(sum(
            'DELETE FROM content_providers' in str(statement)
            for statement,_ in db.calls
        ),1)

    async def test_series_upsert_keeps_in_production_when_tmdb_omits_it(self):
        series={
            'id':22,'adult':False,'name':'Synthetic series',
            'overview':'Synthetic overview','poster_path':'/series.jpg',
            'first_air_date':'2000-01-01','original_language':'ja',
        }
        db=RecordingPersistDB()

        result=await persist(
            db,series,{'results':{}},'tv','IT','https://image.tmdb.org/t/p/w500'
        )

        statement,params=next(
            (statement,params) for statement,params in db.calls
            if 'INSERT INTO series_details' in str(statement)
        )
        self.assertEqual(result,'imported')
        self.assertIsNone(params['production'])
        self.assertIn(
            'in_production=COALESCE(EXCLUDED.in_production,series_details.in_production)',
            str(statement),
        )

    async def test_english_request_error_is_propagated_not_treated_as_missing(self):
        api=FakeTMDB([
            localized_movie(overview=''),
            TMDBHTTPError(503,unavailable=True),
        ])

        with self.assertRaises(TMDBHTTPError) as raised:
            await localized_details(api,'movie',11,None,10,{'errors':0})

        self.assertEqual(raised.exception.status_code,503)
        self.assertEqual([call[1]['language'] for call in api.calls],['it-IT','en-US'])

    async def test_discover_requests_keep_italian_when_legacy_cli_language_is_english(self):
        import sys
        with patch.object(sys,'argv',['tmdb_catalog','--language','en-US','--region','IT']):
            args=arguments()
        api=FakeTMDB([{'results':[]},{'results':[]}])

        for kind in ('movie','tv'):
            await _discover_page(api,kind,{},1,args.region,None)

        self.assertEqual(args.language,'en-US')
        self.assertEqual([call[0] for call in api.calls],['discover/movie','discover/tv'])
        self.assertEqual([call[1]['language'] for call in api.calls],['it-IT','it-IT'])
        self.assertEqual([call[1]['region'] for call in api.calls],['IT','IT'])
