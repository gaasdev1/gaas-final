"""Auth contract tests: mocked upstream/DB, no external requests or real writes."""
import unittest
from unittest.mock import AsyncMock, patch
from uuid import UUID
import httpx
from fastapi import HTTPException
from app.main import app
from app.api.deps import current_user
from app.api.routes.onboarding import save_onboarding
from app.models.entities import Profile
from app.schemas import OnboardingIn

USER_ID = UUID('00000000-0000-4000-8000-000000000001')
SESSION = {'access_token': 'TEST_ONLY_ACCESS', 'refresh_token': 'TEST_ONLY_REFRESH', 'expires_in': 3600, 'user': {'id': str(USER_ID)}}


class AuthFlowTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.client = httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url='http://test-only')

    async def asyncTearDown(self):
        await self.client.aclose()

    async def test_login_preserves_refresh_and_identity(self):
        with patch('app.api.routes.auth.sign_in', AsyncMock(return_value=SESSION)):
            response = await self.client.post('/auth/login', json={'email': 'test@example.com', 'password': 'TEST_ONLY_PASSWORD'})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()['refresh_token'], 'TEST_ONLY_REFRESH')
        self.assertEqual(response.json()['user_id'], str(USER_ID))
        self.assertIsInstance(response.json()['expires_at'], int)

    async def test_registration_without_session_requires_confirmation(self):
        with patch('app.api.routes.auth.sign_up', AsyncMock(return_value={'user': {'id': str(USER_ID)}})):
            response = await self.client.post('/auth/register', json={'email': 'test@example.com', 'password': 'TEST_ONLY_PASSWORD', 'username': 'fixture'})
        self.assertEqual(response.status_code, 200)
        self.assertTrue(response.json()['requires_email_confirmation'])
        self.assertIsNone(response.json()['session'])

    async def test_auto_confirmed_registration_returns_session(self):
        with patch('app.api.routes.auth.sign_up', AsyncMock(return_value=SESSION)):
            response = await self.client.post('/auth/register', json={'email': 'test@example.com', 'password': 'TEST_ONLY_PASSWORD', 'username': 'fixture'})
        self.assertEqual(response.json()['session']['access_token'], 'TEST_ONLY_ACCESS')
        self.assertFalse(response.json()['requires_email_confirmation'])

    async def test_refresh_uses_refresh_grant_only(self):
        upstream = AsyncMock(return_value=SESSION)
        with patch('app.api.routes.auth.supabase_request', upstream):
            response = await self.client.post('/auth/refresh', json={'refresh_token': 'TEST_ONLY_REFRESH'})
        self.assertEqual(response.status_code, 200)
        upstream.assert_awaited_once_with('POST', 'token?grant_type=refresh_token', json={'refresh_token': 'TEST_ONLY_REFRESH'})

    async def test_logout_accepts_empty_upstream_response_and_local_scope(self):
        upstream = AsyncMock(return_value={})
        with patch('app.api.routes.auth.supabase_request', upstream):
            response = await self.client.post('/auth/logout', headers={'Authorization': 'Bearer TEST_ONLY_ACCESS'})
        self.assertEqual(response.status_code, 204)
        upstream.assert_awaited_once_with('POST', 'logout?scope=local', token='TEST_ONLY_ACCESS')

    async def test_missing_profile_does_not_create_it_during_read(self):
        db = AsyncMock(); db.get.return_value = None
        with patch('app.api.deps.get_auth_user', AsyncMock(return_value={'id': str(USER_ID)})):
            with self.assertRaises(HTTPException) as result:
                await current_user('TEST_ONLY_ACCESS', db)
        self.assertEqual(result.exception.status_code, 404)
        db.commit.assert_not_awaited()

    async def test_profile_db_failure_is_not_treated_as_absence(self):
        db = AsyncMock(); db.get.side_effect = RuntimeError('synthetic database unavailable')
        with patch('app.api.deps.get_auth_user', AsyncMock(return_value={'id': str(USER_ID)})):
            with self.assertRaises(RuntimeError): await current_user('TEST_ONLY_ACCESS', db)
        db.commit.assert_not_awaited()

    async def test_completed_onboarding_does_not_overwrite_preferences(self):
        user = Profile(id=USER_ID, onboarding_completed=True)
        db = AsyncMock()
        result = await save_onboarding(OnboardingIn(favorite_genres=['synthetic']), user, db)
        self.assertTrue(result['already_completed'])
        db.scalar.assert_not_awaited(); db.commit.assert_not_awaited()

    async def test_recovery_does_not_send_mail_without_verified_redirect_configuration(self):
        with patch('app.api.routes.auth.get_settings') as settings, patch('app.api.routes.auth.supabase_request', AsyncMock()) as upstream:
            settings.return_value.auth_redirect_url = None
            response = await self.client.post('/auth/recover', json={'email': 'test@example.com'})
        self.assertEqual(response.status_code, 503)
        self.assertEqual(response.json()['detail']['code'], 'recovery_not_configured')
        upstream.assert_not_awaited()

    async def test_recovery_uses_exact_callback_and_no_pkce_challenge(self):
        from app.config.settings import get_settings
        settings = get_settings().model_copy(update={'auth_redirect_url': 'http://localhost:8081/auth/callback'})
        with patch('app.api.routes.auth.get_settings', return_value=settings), patch('app.auth.supabase.get_settings', return_value=settings), patch('app.api.routes.auth.supabase_request', AsyncMock(return_value={})) as upstream:
            response = await self.client.post('/auth/recover', json={'email': 'test@example.com'})
        self.assertEqual(response.status_code, 200)
        upstream.assert_awaited_once_with('POST', 'recover?redirect_to=http%3A%2F%2Flocalhost%3A8081%2Fauth%2Fcallback', json={'email': 'test@example.com'})

    async def test_password_update_requires_user_token_and_never_targets_arbitrary_user(self):
        upstream = AsyncMock(return_value={})
        with patch('app.api.routes.auth.supabase_request', upstream):
            response = await self.client.post('/auth/password', json={'password': 'TEST_ONLY_PASSWORD'}, headers={'Authorization': 'Bearer TEST_ONLY_RECOVERY'})
        self.assertEqual(response.status_code, 200)
        upstream.assert_awaited_once_with('PUT', 'user', token='TEST_ONLY_RECOVERY', json={'password': 'TEST_ONLY_PASSWORD'})

    async def test_invalid_auth_input_does_not_echo_password(self):
        response = await self.client.post('/auth/register', json={'email': 'test@example.com', 'password': 'secret', 'username': 'fixture'})
        self.assertEqual(response.status_code, 422)
        self.assertNotIn('secret', response.text)

    async def test_callback_identity_is_verified_by_supabase(self):
        with patch('app.api.routes.auth.get_auth_user', AsyncMock(return_value={'id': str(USER_ID)})) as verify:
            response = await self.client.get('/auth/user', headers={'Authorization': 'Bearer TEST_ONLY_RECOVERY'})
        self.assertEqual(response.json()['id'], str(USER_ID))
        verify.assert_awaited_once_with('TEST_ONLY_RECOVERY')

    async def test_native_recovery_uses_only_configured_callback_and_missing_config_does_not_send_email(self):
        from app.config.settings import get_settings
        settings=get_settings().model_copy(update={'auth_native_redirect_url':'gaas://auth/callback'})
        with patch('app.api.routes.auth.get_settings',return_value=settings),patch('app.auth.supabase.get_settings',return_value=settings),patch('app.api.routes.auth.supabase_request',AsyncMock(return_value={})) as upstream:
            response=await self.client.post('/auth/recover',json={'email':'test@example.com'},headers={'X-GAAS-Client':'ios'})
        self.assertEqual(response.status_code,200)
        self.assertIn('redirect_to=gaas%3A%2F%2Fauth%2Fcallback',upstream.call_args.args[1])
        settings=settings.model_copy(update={'auth_native_redirect_url':None})
        with patch('app.auth.supabase.get_settings',return_value=settings),patch('app.api.routes.auth.supabase_request',AsyncMock()) as upstream:
            response=await self.client.post('/auth/recover',json={'email':'test@example.com'},headers={'X-GAAS-Client':'ios'})
        self.assertEqual(response.status_code,503);upstream.assert_not_awaited()


if __name__ == '__main__': unittest.main()
