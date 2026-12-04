import base64
import asyncio
import re
import time
from typing import Any
import httpx
from app.config.settings import get_settings


class TMDBHTTPError(RuntimeError):
    def __init__(self, status_code: int, *, unavailable: bool = False) -> None:
        self.status_code = status_code
        self.unavailable = unavailable
        message = (
            f'TMDB unavailable HTTP {status_code}'
            if unavailable
            else f'TMDB HTTP {status_code}'
        )
        super().__init__(message)


class ExternalApiClient:
    def __init__(self) -> None:
        self.settings = get_settings()
        self._tmdb_last_request = 0.0
        self.tmdb_requests = 0
        self.tmdb_request_limit = None
        self._tmdb_request_lock = asyncio.Lock()
        self.omdb_requests = 0

    async def omdb_get(self, params: dict, client=None) -> dict:
        """Read-only OMDb adapter. Never send an OMDb key to TMDB or log URLs."""
        if not self.settings.omdb_api_key:
            raise RuntimeError('OMDB_API_KEY missing')
        allowed = {'i', 't', 's', 'type', 'y', 'plot', 'page'}
        if not params or set(params) - allowed:
            raise ValueError('OMDb parameters not allowed')
        selectors = [name for name in ['i', 't', 's'] if name in params]
        if len(selectors) != 1:
            raise ValueError('OMDb requires one IMDb ID, title or search term')
        selector = selectors[0]
        if selector == 'i':
            if not re.fullmatch(r'tt\d{7,10}', str(params['i'])):
                raise ValueError('Invalid IMDb ID')
        elif not isinstance(params[selector], str) or not 2 <= len(params[selector].strip()) <= 200:
            raise ValueError('Invalid OMDb title/search')
        if 'type' in params and params['type'] not in ['movie', 'series', 'episode']:
            raise ValueError('Invalid OMDb type')
        if 'plot' in params and params['plot'] not in ['short', 'full']:
            raise ValueError('Invalid OMDb plot mode')
        if 'page' in params and (selector != 's' or not isinstance(params['page'], int) or not 1 <= params['page'] <= 100):
            raise ValueError('Invalid OMDb page')
        if 'y' in params and not re.fullmatch(r'\d{4}', str(params['y'])):
            raise ValueError('Invalid OMDb year')
        owned = client is None
        client = client or httpx.AsyncClient(timeout=15, follow_redirects=False)
        try:
            self.omdb_requests += 1
            try:
                response = await client.get('https://www.omdbapi.com/', params={**params, 'apikey': self.settings.omdb_api_key, 'r': 'json'})
            except (httpx.TimeoutException, httpx.RequestError):
                raise RuntimeError('OMDb network/timeout; no automatic retry') from None
            if response.status_code != 200:
                raise RuntimeError(f'OMDb HTTP {response.status_code}')
            try:
                data = response.json()
            except ValueError:
                raise RuntimeError('OMDb invalid JSON') from None
            if not isinstance(data, dict):
                raise RuntimeError('OMDb invalid response')
            if data.get('Response') != 'True':
                error = str(data.get('Error', '')).casefold()
                code = 'key_not_active' if 'key' in error or 'activat' in error else 'limit_reached' if 'limit' in error else 'not_found' if 'not found' in error else 'request_rejected'
                raise RuntimeError('OMDb ' + code)
            if selector == 'i' and data.get('imdbID') != params['i']:
                raise RuntimeError('OMDb identity mismatch')
            return data
        finally:
            if owned:
                await client.aclose()

    async def tmdb_get(self, path: str, params: dict | None = None, client=None) -> dict:
        """Bounded official requests; exception strings never include key-bearing URLs."""
        token = getattr(self.settings, 'tmdb_api_access_token', None)
        if not self.settings.tmdb_api_key and not token:
            raise RuntimeError('TMDB_API_KEY missing')
        if not re.fullmatch(r'(search/(movie|tv|multi)|discover/(movie|tv)|genre/(movie|tv)/list|(movie|tv)/\d+(/watch/providers)?)',path):
            raise ValueError('TMDB path not allowed')
        owned=client is None
        client=client or httpx.AsyncClient(timeout=15)
        try:
            for attempt in range(3):
                async with self._tmdb_request_lock:
                    if self.tmdb_request_limit is not None and self.tmdb_requests >= self.tmdb_request_limit:
                        raise RuntimeError('TMDB request limit reached')
                    await asyncio.sleep(max(0,0.2-(time.monotonic()-self._tmdb_last_request)))
                    self._tmdb_last_request=time.monotonic();self.tmdb_requests+=1
                try:
                    auth_params={} if token else {'api_key':self.settings.tmdb_api_key}
                    response=await client.get(f'{self.settings.tmdb_base_url}/{path}',params={**(params or {}),**auth_params},headers={'Authorization':'Bearer '+token} if token else {})
                except (httpx.TimeoutException,httpx.RequestError):
                    if attempt==2:raise RuntimeError('TMDB network/timeout after bounded retries') from None
                    await asyncio.sleep(2**attempt);continue
                if response.status_code==429 or response.status_code>=500:
                    if attempt==2:raise TMDBHTTPError(response.status_code,unavailable=True)
                    try:pause=float(response.headers.get('Retry-After',2**attempt))
                    except ValueError:pause=2**attempt
                    await asyncio.sleep(min(5,max(0.5,pause)));continue
                if response.status_code!=200:raise TMDBHTTPError(response.status_code)
                return response.json()
            raise RuntimeError('TMDB retry limit')
        finally:
            if owned:await client.aclose()

    async def tmdb_trending(self, media_type: str = "movie") -> list[dict[str, Any]]:
        if not self.settings.tmdb_api_key:
            return []
        url = f"{self.settings.tmdb_base_url}/trending/{media_type}/week"
        async with httpx.AsyncClient(timeout=12) as client:
            res = await client.get(url, params={"api_key": self.settings.tmdb_api_key})
            res.raise_for_status()
            return res.json().get("results", [])

    async def anilist_trending(self, media_type: str = "ANIME") -> list[dict[str, Any]]:
        query = """
        query ($type: MediaType) {
          Page(page: 1, perPage: 25) {
            media(type: $type, sort: TRENDING_DESC) {
              id title { romaji english native } description genres averageScore popularity bannerImage coverImage { extraLarge }
            }
          }
        }
        """
        async with httpx.AsyncClient(timeout=12) as client:
            res = await client.post(self.settings.anilist_api_url, json={"query": query, "variables": {"type": media_type}})
            res.raise_for_status()
            return res.json()["data"]["Page"]["media"]

    async def rawg_trending(self) -> list[dict[str, Any]]:
        if not self.settings.rawg_api_key:
            return []
        async with httpx.AsyncClient(timeout=12) as client:
            res = await client.get(
                f"{self.settings.rawg_base_url}/games",
                params={"key": self.settings.rawg_api_key, "ordering": "-rating", "page_size": 25},
            )
            res.raise_for_status()
            return res.json().get("results", [])

    async def google_books(self, query: str = "award winning fiction") -> list[dict[str, Any]]:
        params = {"q": query, "maxResults": 25}
        if self.settings.google_books_api_key:
            params["key"] = self.settings.google_books_api_key
        async with httpx.AsyncClient(timeout=12) as client:
            res = await client.get(f"{self.settings.google_books_base_url}/volumes", params=params)
            res.raise_for_status()
            return res.json().get("items", [])

    async def open_library(self, query: str = "science fiction") -> list[dict[str, Any]]:
        async with httpx.AsyncClient(timeout=12) as client:
            res = await client.get(f"{self.settings.open_library_base_url}/search.json", params={"q": query, "limit": 25})
            res.raise_for_status()
            return res.json().get("docs", [])

    async def spotify_token(self) -> str | None:
        if not self.settings.spotify_client_id or not self.settings.spotify_client_secret:
            return None
        raw = f"{self.settings.spotify_client_id}:{self.settings.spotify_client_secret}".encode()
        headers = {"Authorization": f"Basic {base64.b64encode(raw).decode()}"}
        async with httpx.AsyncClient(timeout=12) as client:
            res = await client.post(self.settings.spotify_token_url, data={"grant_type": "client_credentials"}, headers=headers)
            res.raise_for_status()
            return res.json()["access_token"]

    async def spotify_podcasts(self, query: str = "storytelling culture technology") -> list[dict[str, Any]]:
        token = await self.spotify_token()
        if not token:
            return []
        headers = {"Authorization": f"Bearer {token}"}
        params = {"q": query, "type": "show", "limit": 25, "market": "US"}
        async with httpx.AsyncClient(timeout=12) as client:
            res = await client.get(f"{self.settings.spotify_api_base_url}/search", params=params, headers=headers)
            res.raise_for_status()
            return res.json().get("shows", {}).get("items", [])
