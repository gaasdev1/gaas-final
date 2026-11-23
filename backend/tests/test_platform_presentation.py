import unittest
from types import SimpleNamespace
from uuid import uuid4
from unittest.mock import AsyncMock,patch
from app.config.platforms import platform_metadata
from app.schemas import OnboardingIn
from app.api.routes.onboarding import save_onboarding
from fastapi import HTTPException

class PlatformPresentation(unittest.TestCase):
 def test_exact_identity_no_channel_or_store_merging(self):
  for external,expected in [(350,'apple'),(2,None),(2243,None),(119,'prime'),(2100,None),(1899,'hbo')]:
   row=platform_metadata({'id':uuid4(),'name':'Original','tmdb_id':external,'verified_offer_count':0},'IT')
   self.assertEqual(row['featured_key'],expected);self.assertEqual(row['verified_offer_count'],0)
 def test_legacy_uuid_without_catalog_identity_is_retained(self):
  identity=uuid4();self.assertEqual(platform_metadata({'id':identity,'name':'Historical','tmdb_id':None},'IT')['id'],str(identity))

class OnboardingPlatforms(unittest.IsolatedAsyncioTestCase):
 async def test_platforms_persist_without_discarding_unrelated_preferences(self):
  platform=uuid4();declared={'favorite_genres':['Comedy'],'avoid_genres':['Drama'],'blocked_genres':['Horror'],'categories':['movie'],'platform_ids':[str(platform)]}
  for supplied in [None,[],[platform]]:
   prefs=SimpleNamespace(preferred_types=['book'],discovery_settings=dict(declared),genre_weights={})
   db=SimpleNamespace(scalar=AsyncMock(return_value=prefs),commit=AsyncMock())
   with patch('app.discovery.catalog.vocabulary',AsyncMock(return_value={'genres':['Comedy'],'platforms':[{'id':str(platform)}]})):
    await save_onboarding(OnboardingIn(favorite_genres=['Comedy'],category_weights={'movie':1},platform_ids=supplied),SimpleNamespace(id=uuid4(),onboarding_completed=False),db)
   self.assertEqual(prefs.discovery_settings['blocked_genres'],['Horror'])
   self.assertEqual(prefs.discovery_settings['avoid_genres'],['Drama'])
   self.assertEqual(prefs.discovery_settings['platform_ids'],declared['platform_ids'] if supplied is None else [str(p) for p in supplied])
   db.commit.assert_awaited_once()
 async def test_unknown_platform_never_commits(self):
  db=SimpleNamespace(scalar=AsyncMock(return_value=SimpleNamespace(preferred_types=[],discovery_settings=None,genre_weights={})),commit=AsyncMock())
  with patch('app.discovery.catalog.vocabulary',AsyncMock(return_value={'genres':[],'platforms':[]})):
   with self.assertRaises(HTTPException):await save_onboarding(OnboardingIn(platform_ids=[uuid4()]),SimpleNamespace(id=uuid4(),onboarding_completed=False),db)
  db.commit.assert_not_awaited()
