"""Real ORM onboarding regression, only in the guarded disposable database."""
import os
import unittest
from uuid import uuid4
from unittest.mock import AsyncMock, patch
from sqlalchemy import select, text
from app.api.routes.onboarding import save_onboarding
from app.models.entities import Profile, UserPreference
from app.schemas import OnboardingIn


@unittest.skipUnless(os.getenv('GAAS_TEST_POSTGRES') == '1', 'Requires guarded isolated PostgreSQL')
class OnboardingPersistenceTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        from discovery_database import fresh_database
        self.engine, self.sessions = await fresh_database()
        self.db = self.sessions()
        self.user = Profile(id=uuid4(), username='TEST_ONLY_ONBOARDING', onboarding_completed=False)
        self.db.add(self.user)
        await self.db.commit()

    async def asyncTearDown(self):
        await self.db.close()
        await self.engine.dispose()

    async def test_new_preferences_empty_platform_selection_persist_and_reread(self):
        await self.check_persistence(existing=False, with_platform=False)

    async def test_existing_preferences_selected_platform_persist_and_reread(self):
        await self.check_persistence(existing=True, with_platform=True)

    async def check_persistence(self, existing, with_platform):
        platform = str(uuid4())
        if existing:
            self.db.add(UserPreference(user_id=self.user.id, preferred_types=['tv'],
                                      genre_weights={}, discovery_settings={}))
            await self.db.commit()
        payload = OnboardingIn(category_weights={'movie': 1}, favorite_genres=['Drama'],
                               platform_ids=[platform] if with_platform else [])
        vocab = {'genres': ['Drama'], 'platforms': [{'id': platform, 'name': 'TEST ONLY PLATFORM'}]}
        with patch('app.discovery.catalog.vocabulary', AsyncMock(return_value=vocab)):
            result = await save_onboarding(payload, self.user, self.db)
        self.assertTrue(result['ok'])
        async with self.sessions() as reader:
            profile = await reader.get(Profile, self.user.id)
            prefs = await reader.scalar(select(UserPreference).where(UserPreference.user_id == self.user.id))
            self.assertTrue(profile.onboarding_completed)
            self.assertEqual(prefs.discovery_settings['platform_ids'], [str(value) for value in payload.platform_ids])
            self.assertIn('movie', prefs.preferred_types)
            self.assertIn('Drama', prefs.discovery_settings['favorite_genres'])
            self.assertEqual(await reader.scalar(text('SELECT count(*) FROM user_preferences WHERE user_id=:u'), {'u': self.user.id}), 1)
            if existing:
                self.assertIn('tv', prefs.preferred_types)
        # A repeated completed onboarding must preserve the first selection.
        repeated = await save_onboarding(OnboardingIn(category_weights={'tv': 1}, platform_ids=[]), self.user, self.db)
        self.assertTrue(repeated['already_completed'])
        async with self.sessions() as reader:
            prefs = await reader.scalar(select(UserPreference).where(UserPreference.user_id == self.user.id))
            self.assertEqual(prefs.discovery_settings['platform_ids'], [str(value) for value in payload.platform_ids])


if __name__ == '__main__':
    unittest.main()
