-- Disposable credit-ledger fixture ONLY. No production wallet or AI calls.
-- Caps are approved server inputs in a future rollout, never a browser parameter.
-- A period/seat is not re-minted on retry, invite replay or member replacement.
BEGIN;
CREATE TABLE scholaverum_family.credit_periods (
  group_id uuid REFERENCES scholaverum_family.groups(id) ON DELETE CASCADE,
  period_start timestamptz NOT NULL,
  period_end timestamptz NOT NULL CHECK(period_end>period_start),
  plan text NOT NULL CHECK(plan IN ('family','family_plus')),
  individual_limit integer NOT NULL CHECK(individual_limit BETWEEN 1 AND 2500),
  shared_limit integer NOT NULL CHECK(shared_limit BETWEEN 0 AND 5000 AND (plan='family_plus' OR shared_limit=0)),
  PRIMARY KEY(group_id,period_start)
);
CREATE TABLE scholaverum_family.credit_caps (
  group_id uuid NOT NULL,
  period_start timestamptz NOT NULL,
  user_id uuid NOT NULL,
  cap integer NOT NULL CHECK(cap BETWEEN 0 AND 5000),
  PRIMARY KEY(group_id,period_start,user_id),
  FOREIGN KEY(group_id,period_start) REFERENCES scholaverum_family.credit_periods(group_id,period_start) ON DELETE CASCADE,
  FOREIGN KEY(group_id,user_id) REFERENCES scholaverum_family.memberships(group_id,user_id) ON DELETE CASCADE
);
CREATE TABLE scholaverum_family.credit_charges (
  request_id uuid PRIMARY KEY,
  group_id uuid NOT NULL,
  period_start timestamptz NOT NULL,
  user_id uuid NOT NULL, -- retained only for applicable period; do not cascade on membership removal
  seat smallint NOT NULL CHECK(seat BETWEEN 1 AND 5),
  source text NOT NULL CHECK(source IN ('individual','shared')),
  amount integer NOT NULL CHECK(amount BETWEEN 1 AND 5000),
  charged_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  FOREIGN KEY(group_id,period_start) REFERENCES scholaverum_family.credit_periods(group_id,period_start) ON DELETE CASCADE
);
CREATE INDEX family_charge_period_seat ON scholaverum_family.credit_charges(group_id,period_start,source,seat);
CREATE INDEX family_charge_period_user ON scholaverum_family.credit_charges(group_id,period_start,source,user_id);
ALTER TABLE scholaverum_family.credit_periods ENABLE ROW LEVEL SECURITY;
ALTER TABLE scholaverum_family.credit_caps ENABLE ROW LEVEL SECURITY;
ALTER TABLE scholaverum_family.credit_charges ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE scholaverum_family.credit_periods,scholaverum_family.credit_caps,scholaverum_family.credit_charges FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT,UPDATE,DELETE ON TABLE scholaverum_family.credit_periods,scholaverum_family.credit_caps,scholaverum_family.credit_charges TO service_role;

-- One period row. A replay cannot replace or increase its budget. Plan/period
-- changes require explicit provider reconciliation, not implicit new credits.
CREATE FUNCTION scholaverum_family.open_credit_period(p_group uuid,p_individual integer,p_shared integer) RETURNS timestamptz
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE g scholaverum_family.groups%ROWTYPE; e scholaverum_family.entitlements%ROWTYPE; c scholaverum_family.credit_periods%ROWTYPE;
BEGIN
  SELECT * INTO g FROM scholaverum_family.groups WHERE id=p_group FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'FAMILY_ACCESS_REQUIRED'; END IF;
  PERFORM scholaverum_family.active_plan(g.owner_id);
  SELECT * INTO e FROM scholaverum_family.entitlements WHERE owner_id=g.owner_id;
  IF p_individual IS NULL OR p_individual NOT BETWEEN 1 AND 2500 OR p_shared IS NULL OR p_shared NOT BETWEEN 0 AND 5000 OR (e.plan='family' AND p_shared<>0) THEN RAISE EXCEPTION 'FAMILY_BUDGET_INVALID'; END IF;
  -- An overlapping provider period must be reconciled, not treated as a fresh cycle.
  IF EXISTS(SELECT 1 FROM scholaverum_family.credit_periods WHERE group_id=p_group AND period_start<>e.period_start AND period_start<e.period_end AND period_end>e.period_start) THEN RAISE EXCEPTION 'FAMILY_PERIOD_RECONCILIATION_REQUIRED'; END IF;
  INSERT INTO scholaverum_family.credit_periods(group_id,period_start,period_end,plan,individual_limit,shared_limit) VALUES(p_group,e.period_start,e.period_end,e.plan,p_individual,p_shared) ON CONFLICT(group_id,period_start) DO NOTHING;
  SELECT * INTO c FROM scholaverum_family.credit_periods WHERE group_id=p_group AND period_start=e.period_start;
  IF c.period_end<>e.period_end OR c.plan<>e.plan OR c.individual_limit<>p_individual OR c.shared_limit<>p_shared THEN RAISE EXCEPTION 'FAMILY_PERIOD_RECONCILIATION_REQUIRED'; END IF;
  RETURN c.period_start;
END $$;

-- Group lock is acquired in every mutator. The current verified provider period must
-- exactly match the funded period; otherwise fail closed for family credits only.
CREATE FUNCTION scholaverum_family.current_credit_period(p_group uuid,p_owner uuid) RETURNS scholaverum_family.credit_periods
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE c scholaverum_family.credit_periods%ROWTYPE; e scholaverum_family.entitlements%ROWTYPE;
BEGIN
  IF NOT EXISTS(SELECT 1 FROM scholaverum_family.groups WHERE id=p_group AND owner_id=p_owner) THEN RAISE EXCEPTION 'FAMILY_ACCESS_REQUIRED'; END IF;
  PERFORM scholaverum_family.active_plan(p_owner);
  SELECT * INTO e FROM scholaverum_family.entitlements WHERE owner_id=p_owner;
  SELECT * INTO c FROM scholaverum_family.credit_periods WHERE group_id=p_group AND period_start=e.period_start AND period_end=e.period_end AND plan=e.plan;
  IF NOT FOUND THEN RAISE EXCEPTION 'FAMILY_PERIOD_RECONCILIATION_REQUIRED'; END IF;
  RETURN c;
END $$;

CREATE FUNCTION scholaverum_family.set_shared_cap(p_actor uuid,p_group uuid,p_member uuid,p_limit integer) RETURNS integer
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE g scholaverum_family.groups%ROWTYPE; c scholaverum_family.credit_periods%ROWTYPE; v_spent bigint; v_other_caps bigint; v_departed_spent bigint;
BEGIN
  SELECT * INTO g FROM scholaverum_family.groups WHERE id=p_group FOR UPDATE;
  IF NOT FOUND OR g.owner_id IS DISTINCT FROM p_actor OR NOT EXISTS(SELECT 1 FROM scholaverum_family.memberships WHERE group_id=p_group AND user_id=p_actor AND seat=1) OR NOT EXISTS(SELECT 1 FROM scholaverum_family.memberships WHERE group_id=p_group AND user_id=p_member) THEN RAISE EXCEPTION 'FAMILY_OWNER_REQUIRED'; END IF;
  c:=scholaverum_family.current_credit_period(p_group,g.owner_id);
  IF c.plan<>'family_plus' OR p_limit IS NULL OR p_limit NOT BETWEEN 0 AND c.shared_limit THEN RAISE EXCEPTION 'FAMILY_BUDGET_INVALID'; END IF;
  SELECT COALESCE(sum(amount),0) INTO v_spent FROM scholaverum_family.credit_charges WHERE group_id=p_group AND period_start=c.period_start AND source='shared' AND user_id=p_member;
  SELECT COALESCE(sum(cap),0) INTO v_other_caps FROM scholaverum_family.credit_caps WHERE group_id=p_group AND period_start=c.period_start AND user_id<>p_member;
  SELECT COALESCE(sum(l.amount),0) INTO v_departed_spent FROM scholaverum_family.credit_charges l WHERE l.group_id=p_group AND l.period_start=c.period_start AND l.source='shared' AND l.user_id<>p_member AND NOT EXISTS(SELECT 1 FROM scholaverum_family.credit_caps a WHERE a.group_id=p_group AND a.period_start=c.period_start AND a.user_id=l.user_id);
  IF p_limit<v_spent OR p_limit+v_other_caps+v_departed_spent>c.shared_limit THEN RAISE EXCEPTION 'FAMILY_POOL_LIMIT'; END IF;
  INSERT INTO scholaverum_family.credit_caps(group_id,period_start,user_id,cap) VALUES(p_group,c.period_start,p_member,p_limit) ON CONFLICT(group_id,period_start,user_id) DO UPDATE SET cap=EXCLUDED.cap;
  RETURN p_limit;
END $$;

-- Internal service-only charge; request ID and exact integer cost MUST be generated
-- by the existing trusted AI billing path, never submitted by an end-user endpoint.
-- Returns the original charge for an identical retry without a new debit.
CREATE FUNCTION scholaverum_family.charge_credit(p_actor uuid,p_group uuid,p_request uuid,p_source text,p_cost integer) RETURNS jsonb
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE g scholaverum_family.groups%ROWTYPE; m scholaverum_family.memberships%ROWTYPE; c scholaverum_family.credit_periods%ROWTYPE; existing scholaverum_family.credit_charges%ROWTYPE; v_user_spent bigint; v_seat_spent bigint; v_pool_spent bigint; v_cap int;
BEGIN
  IF p_request IS NULL OR p_cost IS NULL OR p_cost NOT BETWEEN 1 AND 5000 OR p_source IS NULL OR p_source NOT IN ('individual','shared') THEN RAISE EXCEPTION 'FAMILY_CHARGE_INVALID'; END IF;
  SELECT * INTO g FROM scholaverum_family.groups WHERE id=p_group FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'FAMILY_ACCESS_REQUIRED'; END IF;
  SELECT * INTO m FROM scholaverum_family.memberships WHERE group_id=p_group AND user_id=p_actor;
  IF NOT FOUND THEN RAISE EXCEPTION 'FAMILY_ACCESS_REQUIRED'; END IF;
  c:=scholaverum_family.current_credit_period(p_group,g.owner_id);
  SELECT * INTO existing FROM scholaverum_family.credit_charges WHERE request_id=p_request;
  IF FOUND THEN
    IF existing.group_id<>p_group OR existing.period_start<>c.period_start OR existing.user_id<>p_actor OR existing.source<>p_source OR existing.amount<>p_cost THEN RAISE EXCEPTION 'FAMILY_CHARGE_CONFLICT'; END IF;
    RETURN jsonb_build_object('requestId',p_request,'charged',p_cost,'replayed',true);
  END IF;
  SELECT COALESCE(sum(amount),0) INTO v_user_spent FROM scholaverum_family.credit_charges WHERE group_id=p_group AND period_start=c.period_start AND source=p_source AND user_id=p_actor;
  IF p_source='individual' THEN
    SELECT COALESCE(sum(amount),0) INTO v_seat_spent FROM scholaverum_family.credit_charges WHERE group_id=p_group AND period_start=c.period_start AND source='individual' AND seat=m.seat;
    IF v_user_spent+p_cost>c.individual_limit OR v_seat_spent+p_cost>c.individual_limit THEN RAISE EXCEPTION 'FAMILY_INDIVIDUAL_LIMIT'; END IF;
  ELSE
    SELECT cap INTO v_cap FROM scholaverum_family.credit_caps WHERE group_id=p_group AND period_start=c.period_start AND user_id=p_actor;
    SELECT COALESCE(sum(amount),0) INTO v_pool_spent FROM scholaverum_family.credit_charges WHERE group_id=p_group AND period_start=c.period_start AND source='shared';
    IF c.plan<>'family_plus' OR v_cap IS NULL OR v_user_spent+p_cost>v_cap OR v_pool_spent+p_cost>c.shared_limit THEN RAISE EXCEPTION 'FAMILY_POOL_LIMIT'; END IF;
  END IF;
  INSERT INTO scholaverum_family.credit_charges(request_id,group_id,period_start,user_id,seat,source,amount) VALUES(p_request,p_group,c.period_start,p_actor,m.seat,p_source,p_cost);
  RETURN jsonb_build_object('requestId',p_request,'charged',p_cost,'replayed',false);
END $$;
-- Read-only projection for a paid, funded period. Managers get assigned ceilings
-- and aggregate remaining pool, never another person's individual spending history.
CREATE FUNCTION scholaverum_family.read_credit_summary(p_actor uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path='' AS $$
DECLARE m scholaverum_family.memberships%ROWTYPE; g scholaverum_family.groups%ROWTYPE; e scholaverum_family.entitlements%ROWTYPE; c scholaverum_family.credit_periods%ROWTYPE; v_user bigint; v_seat bigint; v_pool bigint; v_shared bigint; v_cap int; result jsonb;
BEGIN
  SELECT * INTO m FROM scholaverum_family.memberships WHERE user_id=p_actor;
  IF NOT FOUND THEN RETURN NULL; END IF;
  SELECT * INTO g FROM scholaverum_family.groups WHERE id=m.group_id;
  SELECT * INTO e FROM scholaverum_family.entitlements WHERE owner_id=g.owner_id AND status='active' AND period_start<=statement_timestamp() AND period_end>statement_timestamp();
  IF NOT FOUND THEN RETURN NULL; END IF;
  SELECT * INTO c FROM scholaverum_family.credit_periods WHERE group_id=g.id AND period_start=e.period_start AND period_end=e.period_end AND plan=e.plan;
  IF NOT FOUND THEN RETURN NULL; END IF;
  SELECT COALESCE(sum(amount),0) INTO v_user FROM scholaverum_family.credit_charges WHERE group_id=g.id AND period_start=c.period_start AND source='individual' AND user_id=p_actor;
  SELECT COALESCE(sum(amount),0) INTO v_seat FROM scholaverum_family.credit_charges WHERE group_id=g.id AND period_start=c.period_start AND source='individual' AND seat=m.seat;
  SELECT COALESCE(sum(amount),0) INTO v_pool FROM scholaverum_family.credit_charges WHERE group_id=g.id AND period_start=c.period_start AND source='shared';
  SELECT COALESCE(sum(amount),0) INTO v_shared FROM scholaverum_family.credit_charges WHERE group_id=g.id AND period_start=c.period_start AND source='shared' AND user_id=p_actor;
  SELECT cap INTO v_cap FROM scholaverum_family.credit_caps WHERE group_id=g.id AND period_start=c.period_start AND user_id=p_actor;
  result:=jsonb_build_object('individualLimit',c.individual_limit,'individualRemaining',GREATEST(0,c.individual_limit-GREATEST(v_user,v_seat)),'ownSharedCap',COALESCE(v_cap,0),'ownSharedRemaining',GREATEST(0,LEAST(COALESCE(v_cap,0)-v_shared,c.shared_limit-v_pool)),'periodEnd',c.period_end);
  IF g.owner_id=p_actor AND m.seat=1 AND c.plan='family_plus' THEN
    result:=result||jsonb_build_object('sharedPoolLimit',c.shared_limit,'sharedPoolRemaining',GREATEST(0,c.shared_limit-v_pool),'allocations',COALESCE((SELECT jsonb_agg(jsonb_build_object('userId',m2.user_id,'seat',m2.seat,'cap',COALESCE(a.cap,0)) ORDER BY m2.seat) FROM scholaverum_family.memberships m2 LEFT JOIN scholaverum_family.credit_caps a ON a.group_id=m2.group_id AND a.user_id=m2.user_id AND a.period_start=c.period_start WHERE m2.group_id=g.id),'[]'::jsonb));
  END IF;
  RETURN result;
END $$;
REVOKE ALL ON FUNCTION scholaverum_family.read_credit_summary(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION scholaverum_family.read_credit_summary(uuid) TO service_role;
REVOKE ALL ON FUNCTION scholaverum_family.open_credit_period(uuid,integer,integer),scholaverum_family.current_credit_period(uuid,uuid),scholaverum_family.set_shared_cap(uuid,uuid,uuid,integer),scholaverum_family.charge_credit(uuid,uuid,uuid,text,integer) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION scholaverum_family.open_credit_period(uuid,integer,integer),scholaverum_family.current_credit_period(uuid,uuid),scholaverum_family.set_shared_cap(uuid,uuid,uuid,integer),scholaverum_family.charge_credit(uuid,uuid,uuid,text,integer) TO service_role;
COMMIT;
