"""Phone proxy contract tests: no real Auth requests or account writes."""
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2]/'tools'))
from phone_preview import allowed_api_path
from app.api.routes.auth import router


class PhoneAuthProxyTests(unittest.TestCase):
    def test_existing_auth_routes_are_available_through_phone_proxy(self):
        for route in router.routes:
            with self.subTest(path=route.path):
                self.assertTrue(allowed_api_path('/api'+route.path, route.path))

    def test_proxy_keeps_auth_access_restricted_to_known_routes(self):
        for path in ['/auth/admin/users', '/auth/register/extra', '/auth', '/other', '/auth/login\n']:
            with self.subTest(path=path):
                self.assertFalse(allowed_api_path('/api'+path, path))
        self.assertFalse(allowed_api_path('/auth/register', '/auth/register'))

    def test_existing_application_paths_remain_available(self):
        for path in ['/health/db', '/profile', '/discovery/bootstrap', '/swipes']:
            self.assertTrue(allowed_api_path('/api'+path, path))


if __name__ == '__main__':
    unittest.main()
