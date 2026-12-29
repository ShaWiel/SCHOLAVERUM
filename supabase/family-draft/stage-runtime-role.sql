-- DISPOSABLE FAMILY STAGE ONLY. Not a migration. Run only in the separately
-- provisioned family_stage DB after verifying its physical staging resource ID.
-- Requires an existing private marker from a fresh dedicated fixture; never
-- create this marker or role on a production/Supabase database. No password here.
\set ON_ERROR_STOP on
BEGIN;
SELECT pg_catalog.set_config('family.stage_nonce', :'nonce', true) IS NOT NULL AS stage_nonce_set \gset
DO $$ BEGIN
  IF current_database()<>'family_stage' OR current_setting('family.stage_nonce',true)!~'^[a-f0-9]{48}$'
    OR NOT EXISTS(SELECT 1 FROM scholaverum_stage_meta.marker WHERE nonce=current_setting('family.stage_nonce',true))
    OR (SELECT count(*) FROM scholaverum_stage_meta.marker)<>1
    OR EXISTS(SELECT 1 FROM pg_catalog.pg_namespace WHERE nspname NOT IN ('public','auth','scholaverum_family','scholaverum_stage_meta','information_schema') AND nspname NOT LIKE 'pg_%')
    OR EXISTS(SELECT 1 FROM pg_catalog.pg_roles WHERE rolname='family_stage_runtime')
    OR (SELECT count(*) FROM auth.users)<>30
    OR EXISTS(SELECT 1 FROM auth.users WHERE id::text NOT IN (SELECT '00000000-0000-4000-8000-'||lpad(n::text,12,'0') FROM generate_series(1,30)n))
  THEN RAISE EXCEPTION 'not an isolated synthetic Family staging database'; END IF;
END $$;
CREATE ROLE family_stage_runtime NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS NOINHERIT;
REVOKE CREATE ON SCHEMA public FROM PUBLIC;
REVOKE TEMPORARY ON DATABASE family_stage FROM PUBLIC;
GRANT CONNECT ON DATABASE family_stage TO family_stage_runtime;
GRANT USAGE ON SCHEMA scholaverum_stage_meta,scholaverum_family TO family_stage_runtime;
GRANT SELECT ON scholaverum_stage_meta.marker TO family_stage_runtime;
GRANT SELECT,INSERT,UPDATE,DELETE ON ALL TABLES IN SCHEMA scholaverum_family TO family_stage_runtime;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA scholaverum_family TO family_stage_runtime;
-- Only the explicitly named server role can pass these policies inside the
-- disposable test DB. Existing invoker functions and all original RLS remain
-- intact; no grants to anon/authenticated/PUBLIC, no BYPASSRLS or auth schema access.
DO $$ DECLARE r record; BEGIN
  FOR r IN SELECT c.relname FROM pg_catalog.pg_class c JOIN pg_catalog.pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='scholaverum_family' AND c.relkind='r' LOOP
    IF NOT EXISTS(SELECT 1 FROM pg_catalog.pg_class c JOIN pg_catalog.pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='scholaverum_family' AND c.relname=r.relname AND c.relrowsecurity) THEN RAISE EXCEPTION 'Family RLS missing'; END IF;
    EXECUTE format('CREATE POLICY family_stage_runtime_access ON scholaverum_family.%I TO family_stage_runtime USING (true) WITH CHECK (true)',r.relname);
  END LOOP;
END $$;
-- Activation of LOGIN with separately generated credentials is an operator-only
-- staging step, after private connectivity and resource verification, never here.
COMMIT;
