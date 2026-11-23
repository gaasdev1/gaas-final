import unittest
from app.db import uses_transaction_pooler,effective_database_url
from sqlalchemy.engine import make_url

class ConnectionModeTests(unittest.TestCase):
    def test_documented_session_port_is_not_misclassified_as_transaction_mode(self):
        self.assertTrue(uses_transaction_pooler('postgresql://test:test@TEST.pooler.supabase.com:6543/postgres'))
        self.assertFalse(uses_transaction_pooler('postgresql://test:test@TEST.pooler.supabase.com:5432/postgres'))
    def test_session_override_preserves_tenant_credentials_database_and_query(self):
        old=make_url('postgresql+asyncpg://test.tenant:TEST_ONLY@TEST.pooler.supabase.com:6543/postgres?prepared_statement_cache_size=0')
        new=make_url(effective_database_url(old.render_as_string(hide_password=False),'session'))
        self.assertEqual(new,old.set(port=5432))
        self.assertEqual(effective_database_url(str(old),'auto'),str(old))
    def test_an_arbitrary_host_cannot_silently_opt_into_session_mode(self):
        with self.assertRaises(ValueError):effective_database_url('postgresql://test:test@example.com:6543/postgres','session')
