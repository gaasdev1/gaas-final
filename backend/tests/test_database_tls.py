import ssl,unittest
from unittest.mock import patch
from app.db import engine_connect_args
from app.config.settings import Settings

class DatabaseTLSTests(unittest.TestCase):
    def test_supabase_context_verifies_chain_and_hostname_with_scoped_ca(self):
        with patch('app.db.settings',Settings(_env_file=None,database_ssl_verify=True)):
            context=engine_connect_args('postgresql://test:test@TEST.pooler.supabase.com:5432/postgres')['ssl']
        self.assertIsInstance(context,ssl.SSLContext)
        self.assertTrue(context.check_hostname)
        self.assertEqual(context.verify_mode,ssl.CERT_REQUIRED)
        self.assertGreater(context.cert_store_stats()['x509_ca'],0)

    def test_missing_ca_fails_closed_instead_of_falling_back(self):
        with patch('app.db.settings',Settings(_env_file=None,database_ssl_verify=True,database_ssl_ca_file='TEST_ONLY_missing_CA.pem')):
            with self.assertRaises(FileNotFoundError):engine_connect_args('postgresql://test:test@TEST.pooler.supabase.com:5432/postgres')
