"""Disposable local PostgreSQL only; never reads DATABASE_URL from .env."""
from pathlib import Path
from sqlalchemy import text
from sqlalchemy.ext.asyncio import create_async_engine,async_sessionmaker
from app.models.base import Base
from app.models import entities

TEST_URL='postgresql+asyncpg://postgres:gaas-test-only@127.0.0.1:55432/gaas_sprint2'


async def fresh_database(seed_existing=False):
    engine=create_async_engine(TEST_URL)
    assert engine.url.host=='127.0.0.1' and engine.url.port==55432 and engine.url.database=='gaas_sprint2'
    async with engine.begin() as conn:
        await conn.execute(text('DROP SCHEMA public CASCADE'))
        await conn.execute(text('CREATE SCHEMA public'))
        await conn.execute(text("CREATE TYPE swipe_action AS ENUM('like','dislike','not_interested')"))
        await conn.run_sync(Base.metadata.create_all)
        # Recreate the pre-discovery baseline before testing the historical migration.
        await conn.execute(text('ALTER TABLE user_preferences DROP COLUMN discovery_settings'))
        await conn.execute(text('ALTER TABLE content DROP CONSTRAINT content_source_type_external_id_key'))
        await conn.execute(text('ALTER TABLE content ADD CONSTRAINT content_source_external_id_key UNIQUE(source,external_id)'))
        await conn.execute(text('CREATE SCHEMA IF NOT EXISTS auth'))
        await conn.execute(text("CREATE OR REPLACE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$"))
        await conn.execute(text("DO $$ BEGIN CREATE ROLE authenticated; EXCEPTION WHEN duplicate_object THEN NULL; END $$"))
        await conn.execute(text('GRANT USAGE ON SCHEMA auth TO authenticated'))
        await conn.execute(text('GRANT USAGE ON SCHEMA public TO authenticated'))
        await conn.execute(text('CREATE TABLE movie_details(content_id uuid PRIMARY KEY REFERENCES content(id),runtime_minutes int,tagline text,budget bigint,revenue bigint,imdb_id varchar)'))
        await conn.execute(text('CREATE TABLE series_details(content_id uuid PRIMARY KEY REFERENCES content(id),number_of_seasons int,number_of_episodes int,episode_runtime_minutes int,in_production bool,last_air_date date,next_air_date date)'))
        await conn.execute(text('CREATE TABLE providers(id uuid PRIMARY KEY,name varchar UNIQUE,provider_type varchar,logo_url text)'))
        await conn.execute(text('CREATE TABLE content_providers(content_id uuid REFERENCES content(id),provider_id uuid REFERENCES providers(id),availability_type varchar,region_code varchar,url text,PRIMARY KEY(content_id,provider_id,availability_type,region_code))'))
        if seed_existing:
            await conn.execute(text("INSERT INTO profiles(id,username,privacy_setting,onboarding_completed) VALUES('00000000-0000-4000-8000-000000000077','TEST_MIGRATION','public',true)"))
            await conn.execute(text("INSERT INTO content(id,type,source,external_id,title) VALUES('00000000-0000-4000-8000-000000000078','movie','tmdb','TEST_MIGRATION','TEST ONLY existing')"))
            await conn.execute(text("INSERT INTO swipes(id,user_id,content_id,action) VALUES(gen_random_uuid(),'00000000-0000-4000-8000-000000000077','00000000-0000-4000-8000-000000000078','like')"))
            await conn.execute(text("INSERT INTO watchlist(id,user_id,content_id,watched) VALUES(gen_random_uuid(),'00000000-0000-4000-8000-000000000077','00000000-0000-4000-8000-000000000078',false)"))
    sql=(Path(__file__).resolve().parents[1]/'supabase/migrations/20261117103717_discovery_beta.sql').read_text()
    translation_sql=(Path(__file__).resolve().parents[1]/'supabase/migrations/20261202141207_content_translation_metadata.sql').read_text()
    async with engine.connect() as conn:
        raw=await conn.get_raw_connection()
        await raw.driver_connection.execute(sql)
        await raw.driver_connection.execute(translation_sql)
    return engine,async_sessionmaker(engine,expire_on_commit=False)
