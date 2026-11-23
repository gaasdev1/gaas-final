-- Optional rollback BEFORE any new session/receipt exists. Never discards user data.
BEGIN;
SET LOCAL lock_timeout='5s';
DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM public.discovery_sessions) OR EXISTS(SELECT 1 FROM public.decision_receipts) OR EXISTS(SELECT 1 FROM public.discovery_session_decisions)
 THEN RAISE EXCEPTION 'Rollback refused: preserve session and receipt data; use a forward-compatible fix'; END IF;
END $$;
DROP TABLE public.decision_receipts;
DROP TABLE public.discovery_session_decisions;
DROP TABLE public.discovery_sessions;
COMMIT;
