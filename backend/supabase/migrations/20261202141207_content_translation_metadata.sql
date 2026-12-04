BEGIN;
SET LOCAL lock_timeout = '5s';

ALTER TABLE public.content
    ADD COLUMN IF NOT EXISTS title_language varchar,
    ADD COLUMN IF NOT EXISTS description_language varchar,
    ADD COLUMN IF NOT EXISTS translation_status varchar NOT NULL DEFAULT 'unknown',
    ADD COLUMN IF NOT EXISTS translated_at timestamptz;

COMMIT;
