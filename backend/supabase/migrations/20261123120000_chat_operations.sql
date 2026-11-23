BEGIN;
SET LOCAL lock_timeout='5s';
CREATE TABLE public.discovery_chat_operations (
 user_id uuid NOT NULL REFERENCES public.profiles(id),
 request_id uuid NOT NULL,
 payload_hash text NOT NULL,
 base_version bigint NOT NULL,
 status text NOT NULL CHECK(status IN ('RUNNING','COMPLETED','FAILED','UNCERTAIN','ABANDONED')),
 started_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 deadline timestamptz NOT NULL,
 finished_at timestamptz,
 response jsonb,
 PRIMARY KEY(user_id,request_id),
 CHECK((status='COMPLETED')=(response IS NOT NULL))
);
CREATE UNIQUE INDEX discovery_one_active_chat ON public.discovery_chat_operations(user_id)
 WHERE status IN ('RUNNING','UNCERTAIN');
ALTER TABLE public.discovery_chat_operations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.discovery_chat_operations FROM anon,authenticated;
GRANT SELECT ON public.discovery_chat_operations TO authenticated;
CREATE POLICY chat_operation_owner_read ON public.discovery_chat_operations
 FOR SELECT TO authenticated USING(user_id=auth.uid());
COMMENT ON TABLE public.discovery_chat_operations IS
 'Backend-owned single-flight chat ledger. Expiration never authorizes automatic replay or takeover.';
COMMIT;
