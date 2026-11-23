import unittest
from types import SimpleNamespace
import httpx
from app.services.external_clients import ExternalApiClient


class OMDbTests(unittest.IsolatedAsyncioTestCase):
    def api(self):
        api = ExternalApiClient()
        api.settings = SimpleNamespace(omdb_api_key='TEST_ONLY_PRIVATE_OMDB')
        return api

    async def test_official_host_identity_and_provider_key(self):
        requests = []
        def handler(request):
            requests.append(request)
            return httpx.Response(200, json={'Response': 'True', 'imdbID': 'tt0000001', 'Type': 'movie'})
        api = self.api()
        async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as client:
            result = await api.omdb_get({'i': 'tt0000001'}, client)
        self.assertEqual(result['imdbID'], 'tt0000001')
        self.assertEqual(requests[0].url.host, 'www.omdbapi.com')
        self.assertEqual(requests[0].url.scheme, 'https')
        self.assertEqual(requests[0].url.params['apikey'], 'TEST_ONLY_PRIVATE_OMDB')
        self.assertNotIn('api_key', requests[0].url.params)
        self.assertEqual(api.omdb_requests, 1)

    async def test_http_200_error_value_is_not_success_and_never_exposes_key(self):
        for status, body in [(200, {'Response':'False','Error':'Invalid API key: TEST_ONLY_PRIVATE_OMDB'}), (401, {}), (429, {})]:
            calls = []
            def handler(request):
                calls.append(request)
                return httpx.Response(status, json=body)
            async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as client:
                with self.assertRaises(RuntimeError) as error:
                    await self.api().omdb_get({'i':'tt0000001'}, client)
            self.assertNotIn('TEST_ONLY_PRIVATE_OMDB', str(error.exception))
            self.assertNotIn('https:', str(error.exception))
            self.assertEqual(len(calls), 1)

    async def test_invalid_parameters_and_identity_mismatch_are_rejected(self):
        api = self.api()
        for params in [{'i':'not-an-id'}, {'s':'movie','page':101}, {'url':'https://example.com'}, {'t':'title','apikey':'OTHER'}]:
            with self.assertRaises(ValueError):
                await api.omdb_get(params)
        self.assertEqual(api.omdb_requests, 0)
        async with httpx.AsyncClient(transport=httpx.MockTransport(lambda r:httpx.Response(200,json={'Response':'True','imdbID':'tt0000002'}))) as client:
            with self.assertRaises(RuntimeError):
                await api.omdb_get({'i':'tt0000001'}, client)
