-- Optional rollback for the old application, never run by startup/migration discovery.
-- All additive columns and user conversation data are retained for a forward fix.
BEGIN;
SET LOCAL lock_timeout='5s';
DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM public.content GROUP BY source,external_id HAVING count(*)>1) THEN
  RAISE EXCEPTION 'Rollback refused: Film/TV IDs overlap. No catalog data was removed. Keep the new constraint and roll forward.';
 END IF;
END $$;
ALTER TABLE public.content DROP CONSTRAINT content_source_type_external_id_key;
ALTER TABLE public.content ADD CONSTRAINT content_source_external_id_key UNIQUE(source,external_id);
COMMIT;
