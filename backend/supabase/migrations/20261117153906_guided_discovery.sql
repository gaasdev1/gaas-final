-- New purpose: persistent solo sessions and immutable request receipts.
-- Reviewed/tested separately; never run automatically at startup.
BEGIN;
SET LOCAL lock_timeout='5s';
CREATE TABLE public.discovery_sessions (
 id uuid PRIMARY KEY,
 user_id uuid NOT NULL REFERENCES public.profiles(id),
 category text NOT NULL CHECK(category IN ('movie','tv')),
 feed_revision integer NOT NULL,
 intent jsonb NOT NULL,
 candidate_ids uuid[] NOT NULL DEFAULT '{}',
 status text NOT NULL DEFAULT 'ACTIVE' CHECK(status IN ('ACTIVE','READY','CHOSEN','SUPERSEDED','ABANDONED')),
 final_ids uuid[] NOT NULL DEFAULT '{}',
 result_kind text,
 chosen_content_id uuid REFERENCES public.content(id),
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(user_id,id)
);
CREATE UNIQUE INDEX discovery_sessions_one_active ON public.discovery_sessions(user_id) WHERE status IN ('ACTIVE','READY');
CREATE INDEX discovery_sessions_owner_created ON public.discovery_sessions(user_id,created_at DESC);
CREATE TABLE public.discovery_session_decisions (
 user_id uuid NOT NULL,
 session_id uuid NOT NULL,
 content_id uuid NOT NULL REFERENCES public.content(id),
 decision_kind text NOT NULL CHECK(decision_kind IN ('interested','not_now','superlike','watched_liked','watched_disliked')),
 request_id uuid NOT NULL,
 confirmed_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(session_id,content_id),
 FOREIGN KEY(user_id,session_id) REFERENCES public.discovery_sessions(user_id,id)
);
CREATE TABLE public.decision_receipts (
 user_id uuid NOT NULL REFERENCES public.profiles(id),
 request_id uuid NOT NULL,
 content_id uuid NOT NULL REFERENCES public.content(id),
 decision_kind text NOT NULL,
 session_id uuid,
 response jsonb NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(user_id,request_id),
 FOREIGN KEY(user_id,session_id) REFERENCES public.discovery_sessions(user_id,id)
);
ALTER TABLE public.discovery_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.discovery_session_decisions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.decision_receipts ENABLE ROW LEVEL SECURITY;
CREATE POLICY own_session_read ON public.discovery_sessions FOR SELECT TO authenticated USING(auth.uid()=user_id);
CREATE POLICY own_session_decisions_read ON public.discovery_session_decisions FOR SELECT TO authenticated USING(auth.uid()=user_id);
CREATE POLICY own_receipts_read ON public.decision_receipts FOR SELECT TO authenticated USING(auth.uid()=user_id);
REVOKE ALL ON public.discovery_sessions,public.discovery_session_decisions,public.decision_receipts FROM anon,authenticated;
GRANT SELECT ON public.discovery_sessions,public.discovery_session_decisions,public.decision_receipts TO authenticated;
COMMIT;
