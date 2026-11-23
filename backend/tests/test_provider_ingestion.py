import unittest
from unittest.mock import patch,AsyncMock
from types import SimpleNamespace
import httpx
from app.services.external_clients import ExternalApiClient
from app.ingestion.tmdb_catalog import normalized,strata


class ProviderTests(unittest.IsolatedAsyncioTestCase):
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

    async def test_diversity_plan_and_quality_filters(self):
        rules=strata('movie')
        self.assertGreater(len({r['with_original_language'] for r in rules}),5)
        self.assertGreater(len({r['with_genres'] for r in rules}),5)
        self.assertGreater(len({r['primary_release_date.gte'] for r in rules}),4)
        base={'id':1,'title':'TEST ONLY','adult':False,'overview':'Synthetic isolated fixture','poster_path':'/test.jpg','release_date':'2000-01-01'}
        self.assertIsNotNone(normalized(base,'movie','https://image.tmdb.org/t/p/w500'))
        for delta in [{'adult':True},{'adult':None},{'overview':''},{'poster_path':None},{'release_date':'2099-01-01'}]:
            self.assertIsNone(normalized({**base,**delta},'movie','https://image.tmdb.org/t/p/w500'))
