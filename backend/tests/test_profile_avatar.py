import unittest
from types import SimpleNamespace
from unittest.mock import AsyncMock
from pydantic import ValidationError
from app.api.routes.profile import AvatarChoice, change_avatar

class AvatarTests(unittest.IsolatedAsyncioTestCase):
    async def test_only_verified_profile_is_modified_and_committed(self):
        user=SimpleNamespace(id='verified-owner',avatar_url=None)
        db=SimpleNamespace(commit=AsyncMock())
        result=await change_avatar(AvatarChoice(avatar_id='robot'),user,db)
        self.assertEqual(user.avatar_url,'gaas-avatar:robot')
        self.assertEqual(result,{'ok':True,'avatar_id':'robot'})
        db.commit.assert_awaited_once()
    async def test_no_success_on_commit_failure(self):
        db=SimpleNamespace(commit=AsyncMock(side_effect=RuntimeError('test only')))
        with self.assertRaises(RuntimeError):
            await change_avatar(AvatarChoice(avatar_id='robot'),SimpleNamespace(avatar_url=None),db)
    def test_no_arbitrary_url_or_unknown_character(self):
        for value in ['https://example.invalid/avatar','unknown','']:
            with self.assertRaises(ValidationError):AvatarChoice(avatar_id=value)
