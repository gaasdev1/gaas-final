-- Prepared for review; never run by application startup.
BEGIN;
SET LOCAL lock_timeout = '5s';
ALTER TABLE public.content DROP CONSTRAINT content_source_external_id_key;
ALTER TABLE public.content ADD CONSTRAINT content_source_type_external_id_key UNIQUE(source, type, external_id);
ALTER TABLE public.providers ADD COLUMN tmdb_id integer;
CREATE UNIQUE INDEX providers_tmdb_id_key ON public.providers(tmdb_id) WHERE tmdb_id IS NOT NULL;
ALTER TABLE public.content_providers ADD COLUMN checked_at timestamptz;
ALTER TABLE public.content_providers ADD COLUMN data_source text;
ALTER TABLE public.user_preferences ADD COLUMN discovery_settings jsonb NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE public.swipes ADD COLUMN decision_kind text CHECK(decision_kind IN ('interested','not_now','superlike','watched_liked','watched_disliked'));
ALTER TABLE public.swipes ADD COLUMN request_id uuid;
ALTER TABLE public.swipes ADD COLUMN decision_version integer NOT NULL DEFAULT 0 CHECK(decision_version >= 0);
ALTER TABLE public.swipes ADD COLUMN updated_at timestamptz NOT NULL DEFAULT now();
CREATE UNIQUE INDEX swipes_user_request_key ON public.swipes(user_id,request_id) WHERE request_id IS NOT NULL;
CREATE TABLE public.discovery_states (
    user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
    intent jsonb NOT NULL DEFAULT '{}'::jsonb,
    conversation jsonb NOT NULL DEFAULT '[]'::jsonb,
    version integer NOT NULL DEFAULT 0,
    feed_revision integer NOT NULL DEFAULT 0,
    seed uuid NOT NULL,
    candidate_ids uuid[] NOT NULL DEFAULT '{}',
    seen_ids uuid[] NOT NULL DEFAULT '{}',
    initialized boolean NOT NULL DEFAULT false,
    updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.discovery_states ENABLE ROW LEVEL SECURITY;
CREATE POLICY discovery_owner ON public.discovery_states FOR ALL TO authenticated
 USING ((SELECT auth.uid())=user_id) WITH CHECK ((SELECT auth.uid())=user_id);
-- No anon grant. Backend always derives user_id from a verified Auth session.
GRANT SELECT,INSERT,UPDATE ON public.discovery_states TO authenticated;
COMMIT;
