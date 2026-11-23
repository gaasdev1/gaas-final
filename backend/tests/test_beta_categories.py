"""Beta boundaries with mocked DB/upstream. No catalog or account writes."""
import unittest
from types import SimpleNamespace
from unittest.mock import AsyncMock, Mock, patch
from uuid import UUID
from fastapi import HTTPException
from sqlalchemy.dialects import postgresql
from app.config.beta import ACTIVE_CATEGORIES, ACTIVE_STORAGE_TYPES, canonical_category
from app.api.routes.feed import feed
from app.api.routes.search import search
from app.api.routes.favorites import favorites
from app.api.routes.top3 import top3
from app.api.routes.sessions import create_session
from app.api.routes.onboarding import save_onboarding
from app.models.entities import Content, Profile, UserPreference
from app.schemas import ContentOut, SessionCreateIn, OnboardingIn

USER = UUID('00000000-0000-4000-8000-000000000001')


class BetaTests(unittest.IsolatedAsyncioTestCase):
    def test_storage_alias_preserves_database_type_and_serializes_tv(self):
        self.assertEqual(ACTIVE_CATEGORIES, ('movie', 'tv'))
        self.assertEqual(ACTIVE_STORAGE_TYPES, ('movie', 'tv', 'series'))
        self.assertEqual(canonical_category('book'), 'book')
        item = Content(id=USER, type='series', source='tmdb', external_id='TEST_ONLY', title='TEST ONLY TV', description=None)
        result = ContentOut.model_validate(item)
        self.assertEqual(result.content_type, 'tv'); self.assertEqual(result.description, '')
        self.assertEqual(item.type, 'series')

    async def test_disabled_feed_and_session_stop_before_database(self):
        db = AsyncMock(); user = Profile(id=USER)
        for category in ['book', 'anime', 'manga', 'game', 'podcast', 'unknown']:
            with self.assertRaises(HTTPException) as result:
                await feed(category, None, None, 'mixed', user, db)
            self.assertEqual(result.exception.status_code, 409)
            with self.assertRaises(HTTPException):
                await create_session(SessionCreateIn(category=category), user)
        db.scalars.assert_not_awaited(); db.scalar.assert_not_awaited()

    async def test_feed_film_and_tv_generate_restricted_queries_and_handle_empty_catalog(self):
        for category in ['movie', 'tv', 'series', None]:
            db = AsyncMock(); db.scalar.return_value = None; db.scalars.return_value = Mock(all=Mock(return_value=[]))
            with patch('httpx.AsyncClient', side_effect=AssertionError('Catalog reads must not call external providers')):
                self.assertEqual(await feed(category, None, None, 'mixed', Profile(id=USER), db), [])
            query = db.scalars.call_args_list[-1].args[0]
            compiled = query.compile(dialect=postgresql.dialect(), compile_kwargs={'literal_binds': True})
            sql = str(compiled)
            self.assertIn("'movie', 'tv', 'series'", sql)
            if category in ['tv', 'series']: self.assertIn("IN ('tv', 'series')", sql)
            db.commit.assert_not_awaited()

    async def test_search_query_excludes_future_types(self):
        # Top3 now reads a real session. Its category boundary is exercised with
        # actual catalog rows in test_guided, rather than a mocked SQL shape.
        for read in [lambda db: search('test', Profile(id=USER), db)]:
            db = AsyncMock(); db.scalar.return_value = None; db.scalars.return_value = Mock(all=Mock(return_value=[]))
            with patch('httpx.AsyncClient', side_effect=AssertionError('Catalog reads must not call external providers')):
                await read(db)
            sql = str(db.scalars.call_args_list[0].args[0].compile(compile_kwargs={'literal_binds': True}))
            self.assertIn("'movie', 'tv', 'series'", sql); db.commit.assert_not_awaited()

    async def test_new_onboarding_rejects_disabled_selection_without_writes(self):
        db = AsyncMock(); user = Profile(id=USER, onboarding_completed=False)
        for weights in [{'book': 1}, {}]:
            with self.assertRaises(HTTPException): await save_onboarding(OnboardingIn(category_weights=weights), user, db)
        db.scalar.assert_not_awaited(); db.commit.assert_not_awaited()

    async def test_existing_onboarding_and_historical_preferences_are_preserved(self):
        db = AsyncMock()
        result = await save_onboarding(OnboardingIn(category_weights={'book': 1}), Profile(id=USER, onboarding_completed=True), db)
        self.assertTrue(result['already_completed']); db.commit.assert_not_awaited()
        prefs = UserPreference(user_id=USER, preferred_types=['book', 'series'])
        db.scalar.return_value = prefs
        await save_onboarding(OnboardingIn(category_weights={'movie': 1, 'tv': 1}), Profile(id=USER, onboarding_completed=False), db)
        self.assertEqual(prefs.preferred_types, ['book', 'series', 'movie', 'tv'])


if __name__ == '__main__': unittest.main()
