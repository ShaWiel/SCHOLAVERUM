-- DEVELOPMENT FIXTURE, NOT A SUPABASE MIGRATION. Do not apply to production.
-- This private schema is deliberately not exposed through PostgREST or Realtime.
-- Only authenticated server-side service adapters may call these functions, after
-- independently verifying the current Auth session and confirmed email. The service
-- role is trusted; never expose its key to clients. No current billing or wallet tables
-- are modified. Provider-event reconciliation is a separate release requirement.
BEGIN;
CREATE SCHEMA scholaverum_family;
REVOKE ALL ON SCHEMA scholaverum_family FROM PUBLIC, anon, authenticated;
GRANT USAGE ON SCHEMA scholaverum_family TO service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA scholaverum_family REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC;

CREATE TABLE scholaverum_family.entitlements (
  owner_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  provider_subscription_id text NOT NULL UNIQUE CHECK (length(provider_subscription_id) BETWEEN 1 AND 128),
  plan text NOT NULL CHECK (plan IN ('family','family_plus')),
  status text NOT NULL CHECK (status IN ('active','canceled','past_due','paused','inactive')),
  period_start timestamptz NOT NULL,
  period_end timestamptz NOT NULL CHECK (period_end > period_start),
  provider_event_at timestamptz NOT NULL,
  provider_event_id text NOT NULL UNIQUE CHECK (length(provider_event_id) BETWEEN 1 AND 128)
);
CREATE TABLE scholaverum_family.groups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  initial_admissions smallint NOT NULL DEFAULT 0 CHECK (initial_admissions BETWEEN 0 AND 4),
  household_accepted_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE TABLE scholaverum_family.memberships (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  group_id uuid NOT NULL REFERENCES scholaverum_family.groups(id) ON DELETE CASCADE,
  seat smallint NOT NULL CHECK (seat BETWEEN 1 AND 5),
  joined_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  UNIQUE(group_id,seat), UNIQUE(group_id,user_id)
);
CREATE TABLE scholaverum_family.invites (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id uuid NOT NULL REFERENCES scholaverum_family.groups(id) ON DELETE CASCADE,
  digest text NOT NULL UNIQUE CHECK (digest ~ '^[0-9a-f]{64}$'),
  recipient_email text NOT NULL CHECK (length(recipient_email) BETWEEN 3 AND 254 AND recipient_email=lower(btrim(recipient_email))),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  expires_at timestamptz NOT NULL,
  consumed_at timestamptz,
  revoked_at timestamptz,
  CHECK (expires_at > created_at), CHECK (consumed_at IS NULL OR revoked_at IS NULL)
);
CREATE INDEX family_invites_group_created ON scholaverum_family.invites(group_id,created_at DESC);
CREATE TABLE scholaverum_family.replacements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id uuid NOT NULL REFERENCES scholaverum_family.groups(id) ON DELETE CASCADE,
  accepted_at timestamptz NOT NULL
);
CREATE INDEX family_replacements_recent ON scholaverum_family.replacements(group_id,accepted_at DESC);
CREATE TABLE scholaverum_family.space_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id uuid NOT NULL,
  author_id uuid NOT NULL,
  kind text NOT NULL CHECK (kind IN ('note','goal','calendar','challenge','document','project')),
  title text NOT NULL CHECK (length(btrim(title)) BETWEEN 1 AND 120),
  body text NOT NULL CHECK (length(btrim(body)) BETWEEN 1 AND 5000),
  due_at timestamptz CHECK (due_at IS NULL OR kind='calendar'),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  FOREIGN KEY(group_id,author_id) REFERENCES scholaverum_family.memberships(group_id,user_id) ON DELETE CASCADE
);
CREATE INDEX family_space_group_created ON scholaverum_family.space_items(group_id,created_at);

CREATE TABLE scholaverum_family.analytics_consent (
  user_id uuid PRIMARY KEY,
  group_id uuid NOT NULL,
  consented_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  FOREIGN KEY(group_id,user_id) REFERENCES scholaverum_family.memberships(group_id,user_id) ON DELETE CASCADE
);

-- No client grants or RLS policies: the only supported caller is a trusted server.
ALTER TABLE scholaverum_family.entitlements ENABLE ROW LEVEL SECURITY;
ALTER TABLE scholaverum_family.groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE scholaverum_family.memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE scholaverum_family.invites ENABLE ROW LEVEL SECURITY;
ALTER TABLE scholaverum_family.replacements ENABLE ROW LEVEL SECURITY;
ALTER TABLE scholaverum_family.space_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE scholaverum_family.analytics_consent ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON ALL TABLES IN SCHEMA scholaverum_family FROM PUBLIC, anon, authenticated;
GRANT SELECT,INSERT,UPDATE,DELETE ON ALL TABLES IN SCHEMA scholaverum_family TO service_role;

-- Internal helper locks current entitlement so a concurrent cancellation cannot
-- interleave with admission. All mutation functions lock the group first, then this.
CREATE FUNCTION scholaverum_family.active_plan(p_owner uuid) RETURNS text
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE v_plan text;
BEGIN
  SELECT plan INTO v_plan FROM scholaverum_family.entitlements WHERE owner_id=p_owner
    AND status='active' AND period_start <= clock_timestamp() AND period_end > clock_timestamp() FOR UPDATE;
  IF v_plan IS NULL THEN RAISE EXCEPTION 'FAMILY_ACCESS_REQUIRED' USING ERRCODE='P0001'; END IF;
  RETURN v_plan;
END $$;

CREATE FUNCTION scholaverum_family.create_group(p_actor uuid,p_household_accepted boolean,p_purchase_eligible boolean) RETURNS uuid
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE v_id uuid;
BEGIN
  IF p_actor IS NULL OR p_household_accepted IS DISTINCT FROM true OR p_purchase_eligible IS DISTINCT FROM true THEN RAISE EXCEPTION 'FAMILY_CREATION_NOT_ALLOWED'; END IF;
  PERFORM scholaverum_family.active_plan(p_actor);
  IF EXISTS(SELECT 1 FROM scholaverum_family.memberships WHERE user_id=p_actor) THEN RAISE EXCEPTION 'FAMILY_ALREADY_MEMBER'; END IF;
  INSERT INTO scholaverum_family.groups(owner_id,household_accepted_at) VALUES(p_actor,clock_timestamp()) RETURNING id INTO v_id;
  INSERT INTO scholaverum_family.memberships(user_id,group_id,seat) VALUES(p_actor,v_id,1);
  RETURN v_id;
END $$;

CREATE FUNCTION scholaverum_family.issue_invite(p_actor uuid,p_group uuid,p_digest text,p_recipient_email text) RETURNS uuid
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE g scholaverum_family.groups%ROWTYPE; v_id uuid; v_now timestamptz; v_pending int;
BEGIN
  SELECT * INTO g FROM scholaverum_family.groups WHERE id=p_group FOR UPDATE;
  IF NOT FOUND OR g.owner_id IS DISTINCT FROM p_actor OR NOT EXISTS(SELECT 1 FROM scholaverum_family.memberships WHERE group_id=p_group AND user_id=p_actor AND seat=1) THEN RAISE EXCEPTION 'FAMILY_OWNER_REQUIRED'; END IF;
  PERFORM scholaverum_family.active_plan(g.owner_id);
  v_now:=clock_timestamp();
  IF p_digest IS NULL OR p_digest !~ '^[0-9a-f]{64}$' OR p_recipient_email IS NULL OR length(p_recipient_email)>254 OR p_recipient_email !~ '^[^[:space:]@]+@[^[:space:]@]+$' THEN RAISE EXCEPTION 'INVALID_FAMILY_INVITE'; END IF;
  IF (SELECT count(*) FROM scholaverum_family.memberships WHERE group_id=p_group)>=5 THEN RAISE EXCEPTION 'FAMILY_FULL'; END IF;
  SELECT count(*) INTO v_pending FROM scholaverum_family.invites WHERE group_id=p_group AND consumed_at IS NULL AND revoked_at IS NULL AND expires_at>v_now;
  IF v_pending>=4 OR (SELECT count(*) FROM scholaverum_family.invites WHERE group_id=p_group AND created_at>v_now-interval '24 hours')>=10 THEN RAISE EXCEPTION 'FAMILY_INVITE_LIMIT'; END IF;
  INSERT INTO scholaverum_family.invites(group_id,digest,recipient_email,created_at,expires_at) VALUES(p_group,p_digest,lower(btrim(p_recipient_email)),v_now,v_now+interval '24 hours') RETURNING id INTO v_id;
  RETURN v_id;
END $$;

CREATE FUNCTION scholaverum_family.revoke_invite(p_actor uuid,p_group uuid,p_invite uuid) RETURNS boolean
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE g scholaverum_family.groups%ROWTYPE;
BEGIN
  SELECT * INTO g FROM scholaverum_family.groups WHERE id=p_group FOR UPDATE;
  IF NOT FOUND OR g.owner_id IS DISTINCT FROM p_actor OR NOT EXISTS(SELECT 1 FROM scholaverum_family.memberships WHERE group_id=p_group AND user_id=p_actor AND seat=1) THEN RAISE EXCEPTION 'FAMILY_OWNER_REQUIRED'; END IF;
  UPDATE scholaverum_family.invites SET revoked_at=clock_timestamp() WHERE id=p_invite AND group_id=p_group AND consumed_at IS NULL AND revoked_at IS NULL;
  RETURN FOUND;
END $$;

-- Digest derived by server from a cryptographically random raw invite token.
-- The globally unique membership key handles concurrent admissions across groups;
-- locking group serializes admissions/revocation in the same group. A failed insert
-- rolls back the entire statement including the consumed invite and seat counter.
CREATE FUNCTION scholaverum_family.accept_invite(p_actor uuid,p_verified_email text,p_digest text,p_household_accepted boolean) RETURNS uuid
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE g scholaverum_family.groups%ROWTYPE; i scholaverum_family.invites%ROWTYPE; v_group uuid; v_seat smallint; v_now timestamptz;
BEGIN
  IF p_actor IS NULL OR p_verified_email IS NULL OR length(p_verified_email)>254 OR p_digest IS NULL OR p_digest !~ '^[0-9a-f]{64}$' OR p_household_accepted IS DISTINCT FROM true THEN RAISE EXCEPTION 'FAMILY_INVITE_NOT_ACCEPTED'; END IF;
  SELECT group_id INTO v_group FROM scholaverum_family.invites WHERE digest=p_digest;
  IF v_group IS NULL THEN RAISE EXCEPTION 'FAMILY_INVITE_NOT_ACCEPTED'; END IF;
  SELECT * INTO g FROM scholaverum_family.groups WHERE id=v_group FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'FAMILY_INVITE_NOT_ACCEPTED'; END IF;
  PERFORM scholaverum_family.active_plan(g.owner_id);
  v_now:=clock_timestamp();
  SELECT * INTO i FROM scholaverum_family.invites WHERE digest=p_digest AND group_id=v_group FOR UPDATE;
  IF NOT FOUND OR i.consumed_at IS NOT NULL OR i.revoked_at IS NOT NULL OR i.expires_at<=v_now OR i.recipient_email IS DISTINCT FROM lower(btrim(p_verified_email)) THEN RAISE EXCEPTION 'FAMILY_INVITE_NOT_ACCEPTED'; END IF;
  IF EXISTS(SELECT 1 FROM scholaverum_family.memberships WHERE user_id=p_actor) THEN RAISE EXCEPTION 'FAMILY_ALREADY_MEMBER'; END IF;
  SELECT s INTO v_seat FROM pg_catalog.generate_series(2,5) AS s WHERE NOT EXISTS(SELECT 1 FROM scholaverum_family.memberships m WHERE m.group_id=v_group AND m.seat=s) ORDER BY s LIMIT 1;
  IF v_seat IS NULL THEN RAISE EXCEPTION 'FAMILY_FULL'; END IF;
  IF g.initial_admissions=4 AND (SELECT count(*) FROM scholaverum_family.replacements WHERE group_id=v_group AND accepted_at>v_now-interval '30 days')>=2 THEN RAISE EXCEPTION 'FAMILY_REPLACEMENT_LIMIT'; END IF;
  INSERT INTO scholaverum_family.memberships(user_id,group_id,seat) VALUES(p_actor,v_group,v_seat);
  UPDATE scholaverum_family.invites SET consumed_at=v_now WHERE id=i.id;
  IF g.initial_admissions<4 THEN UPDATE scholaverum_family.groups SET initial_admissions=initial_admissions+1 WHERE id=v_group;
  ELSE INSERT INTO scholaverum_family.replacements(group_id,accepted_at) VALUES(v_group,v_now); END IF;
  RETURN v_group;
END $$;

-- Cancellation does not prevent a member leaving, and the owner's own account is
-- never deleted. Shared copies are cascaded by the membership FK; private files remain.
CREATE FUNCTION scholaverum_family.remove_member(p_actor uuid,p_group uuid,p_member uuid) RETURNS boolean
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE g scholaverum_family.groups%ROWTYPE;
BEGIN
  SELECT * INTO g FROM scholaverum_family.groups WHERE id=p_group FOR UPDATE;
  IF NOT FOUND OR p_actor IS NULL OR p_member IS NULL OR p_member=g.owner_id OR NOT EXISTS(SELECT 1 FROM scholaverum_family.memberships WHERE group_id=p_group AND user_id=p_actor) OR (p_actor<>g.owner_id AND p_actor<>p_member) THEN RAISE EXCEPTION 'FAMILY_REMOVE_NOT_ALLOWED'; END IF;
  DELETE FROM scholaverum_family.memberships WHERE group_id=p_group AND user_id=p_member AND seat>1;
  RETURN FOUND;
END $$;

CREATE FUNCTION scholaverum_family.add_space_item(p_actor uuid,p_group uuid,p_kind text,p_title text,p_body text,p_due_at timestamptz,p_confirmed_share boolean) RETURNS uuid
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE g scholaverum_family.groups%ROWTYPE; v_plan text; v_max int; v_chars int; v_id uuid;
BEGIN
  SELECT * INTO g FROM scholaverum_family.groups WHERE id=p_group FOR UPDATE;
  IF NOT FOUND OR p_confirmed_share IS DISTINCT FROM true OR NOT EXISTS(SELECT 1 FROM scholaverum_family.memberships WHERE group_id=p_group AND user_id=p_actor) THEN RAISE EXCEPTION 'FAMILY_SHARE_NOT_ALLOWED'; END IF;
  v_plan:=scholaverum_family.active_plan(g.owner_id); v_max:=CASE WHEN v_plan='family_plus' THEN 100 ELSE 30 END; v_chars:=CASE WHEN v_plan='family_plus' THEN 5000 ELSE 2000 END;
  IF p_kind IS NULL OR p_title IS NULL OR p_body IS NULL OR length(p_title)>120 OR length(p_body)>v_chars OR length(btrim(p_title))=0 OR length(btrim(p_body))=0 OR NOT (p_kind IN ('note','goal','calendar','challenge') OR (v_plan='family_plus' AND p_kind IN ('document','project'))) OR (p_due_at IS NOT NULL AND p_kind<>'calendar') THEN RAISE EXCEPTION 'FAMILY_SHARE_NOT_ALLOWED'; END IF;
  IF (SELECT count(*) FROM scholaverum_family.space_items WHERE group_id=p_group)>=v_max THEN RAISE EXCEPTION 'FAMILY_SPACE_FULL'; END IF;
  INSERT INTO scholaverum_family.space_items(group_id,author_id,kind,title,body,due_at) VALUES(p_group,p_actor,p_kind,btrim(p_title),btrim(p_body),p_due_at) RETURNING id INTO v_id;
  RETURN v_id;
END $$;

CREATE FUNCTION scholaverum_family.delete_space_item(p_actor uuid,p_group uuid,p_item uuid) RETURNS boolean
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE g scholaverum_family.groups%ROWTYPE;
BEGIN
  SELECT * INTO g FROM scholaverum_family.groups WHERE id=p_group FOR UPDATE;
  IF NOT FOUND OR NOT EXISTS(SELECT 1 FROM scholaverum_family.memberships WHERE group_id=p_group AND user_id=p_actor) THEN RAISE EXCEPTION 'FAMILY_ACCESS_REQUIRED'; END IF;
  DELETE FROM scholaverum_family.space_items WHERE id=p_item AND group_id=p_group AND (author_id=p_actor OR g.owner_id=p_actor);
  RETURN FOUND;
END $$;

CREATE FUNCTION scholaverum_family.set_analytics_consent(p_actor uuid,p_group uuid,p_enabled boolean) RETURNS boolean
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE g scholaverum_family.groups%ROWTYPE;
BEGIN
  SELECT * INTO g FROM scholaverum_family.groups WHERE id=p_group FOR UPDATE;
  IF NOT FOUND OR p_enabled IS NULL OR NOT EXISTS(SELECT 1 FROM scholaverum_family.memberships WHERE group_id=p_group AND user_id=p_actor) THEN RAISE EXCEPTION 'FAMILY_ACCESS_REQUIRED'; END IF;
  IF p_enabled THEN
    PERFORM scholaverum_family.active_plan(g.owner_id);
    INSERT INTO scholaverum_family.analytics_consent(user_id,group_id) VALUES(p_actor,p_group) ON CONFLICT(user_id) DO NOTHING;
  ELSE DELETE FROM scholaverum_family.analytics_consent WHERE group_id=p_group AND user_id=p_actor; END IF;
  RETURN p_enabled;
END $$;

-- No raw invitation digest, recipient email, payment identifiers or private profile
-- content in the result. Manager roster contains seat IDs only; members cannot see it.
-- groupId is for the internal adapter; strip it before returning to browser.
CREATE FUNCTION scholaverum_family.read_dashboard(p_actor uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path='' AS $$
DECLARE m scholaverum_family.memberships%ROWTYPE; g scholaverum_family.groups%ROWTYPE; v_plan text; v_active boolean; result jsonb;
BEGIN
  SELECT * INTO m FROM scholaverum_family.memberships WHERE user_id=p_actor;
  IF NOT FOUND THEN RETURN NULL; END IF;
  SELECT * INTO g FROM scholaverum_family.groups WHERE id=m.group_id;
  IF NOT FOUND THEN RETURN NULL; END IF;
  SELECT plan INTO v_plan FROM scholaverum_family.entitlements WHERE owner_id=g.owner_id AND status='active' AND period_start<=statement_timestamp() AND period_end>statement_timestamp();
  v_active:=v_plan IS NOT NULL;
  result:=jsonb_build_object('groupId',g.id,'ownSeat',m.seat,'role',CASE WHEN m.seat=1 AND g.owner_id=p_actor THEN 'owner' ELSE 'member' END,'active',v_active,'plan',v_plan,'occupiedSeats',(SELECT count(*) FROM scholaverum_family.memberships WHERE group_id=g.id),'maxSeats',5,'ownAnalyticsConsent',EXISTS(SELECT 1 FROM scholaverum_family.analytics_consent WHERE group_id=g.id AND user_id=p_actor),'space',CASE WHEN v_active THEN COALESCE((SELECT jsonb_agg(jsonb_build_object('id',id,'kind',kind,'title',title,'body',body,'dueAt',due_at,'createdAt',created_at,'canDelete',author_id=p_actor OR g.owner_id=p_actor) ORDER BY created_at) FROM scholaverum_family.space_items WHERE group_id=g.id),'[]'::jsonb) ELSE '[]'::jsonb END);
  IF m.seat=1 AND g.owner_id=p_actor THEN
    -- A vacant seat must not renumber the remaining accounts. Only the owner sees this mapping.
    result:=result||jsonb_build_object('memberSeats',COALESCE((
      SELECT jsonb_agg(jsonb_build_object('userId',user_id,'seat',seat) ORDER BY seat)
      FROM scholaverum_family.memberships WHERE group_id=g.id AND seat>1
    ),'[]'::jsonb),'memberIds',COALESCE((SELECT jsonb_agg(user_id ORDER BY seat) FROM scholaverum_family.memberships WHERE group_id=g.id AND seat>1),'[]'::jsonb),'initialSeatsRemaining',4-g.initial_admissions,'replacementsRemaining',GREATEST(0,2-(SELECT count(*) FROM scholaverum_family.replacements WHERE group_id=g.id AND accepted_at>statement_timestamp()-interval '30 days')),'pendingInvites',COALESCE((SELECT jsonb_agg(jsonb_build_object('id',id,'expiresAt',expires_at) ORDER BY created_at) FROM scholaverum_family.invites WHERE group_id=g.id AND consumed_at IS NULL AND revoked_at IS NULL AND expires_at>statement_timestamp()),'[]'::jsonb));
  END IF;
  RETURN result;
END $$;

REVOKE ALL ON ALL FUNCTIONS IN SCHEMA scholaverum_family FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA scholaverum_family TO service_role;
COMMIT;
