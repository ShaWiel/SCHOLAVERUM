\set ON_ERROR_STOP on
DO $$ BEGIN
  IF EXISTS(SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='scholaverum_family' AND c.relkind='r' AND (NOT c.relrowsecurity OR has_table_privilege('authenticated',c.oid,'SELECT') OR has_table_privilege('anon',c.oid,'INSERT'))) THEN RAISE EXCEPTION 'credit table grants unsafe'; END IF;
  IF EXISTS(SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='scholaverum_family' AND (p.prosecdef OR has_function_privilege('authenticated',p.oid,'EXECUTE') OR has_function_privilege('anon',p.oid,'EXECUTE'))) THEN RAISE EXCEPTION 'credit function grants unsafe'; END IF;
END $$;
SET ROLE service_role;
DO $$ DECLARE g uuid; h uuid; member uuid:='00000000-0000-4000-8000-000000000018'; owner uuid:='00000000-0000-4000-8000-000000000011'; period timestamptz; r jsonb; BEGIN
  SELECT id INTO g FROM scholaverum_family.groups WHERE owner_id=owner;
  period:=scholaverum_family.open_credit_period(g,10,5);
  IF scholaverum_family.open_credit_period(g,10,5)<>period THEN RAISE EXCEPTION 'period replay result'; END IF;
  BEGIN PERFORM scholaverum_family.open_credit_period(g,11,5); RAISE EXCEPTION 'expected denial'; EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'FAMILY_PERIOD_RECONCILIATION_REQUIRED' THEN RAISE; END IF; END;
  PERFORM scholaverum_family.issue_invite(owner,g,repeat('5',64),'credit18@example.test');
  PERFORM scholaverum_family.accept_invite(member,'credit18@example.test',repeat('5',64),true);
  PERFORM scholaverum_family.set_shared_cap(owner,g,owner,3);
  PERFORM scholaverum_family.set_shared_cap(owner,g,member,2);
  BEGIN PERFORM scholaverum_family.set_shared_cap(owner,g,member,3); RAISE EXCEPTION 'expected denial'; EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'FAMILY_POOL_LIMIT' THEN RAISE; END IF; END;
  BEGIN PERFORM scholaverum_family.set_shared_cap(member,g,member,1); RAISE EXCEPTION 'expected denial'; EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'FAMILY_OWNER_REQUIRED' THEN RAISE; END IF; END;
  r:=scholaverum_family.charge_credit(member,g,'10000000-0000-4000-8000-000000000001','individual',9);
  IF (r->>'replayed')::boolean THEN RAISE EXCEPTION 'unexpected replay'; END IF;
  r:=scholaverum_family.charge_credit(member,g,'10000000-0000-4000-8000-000000000001','individual',9);
  IF NOT (r->>'replayed')::boolean THEN RAISE EXCEPTION 'retry debited twice'; END IF;
  IF (SELECT count(*) FROM scholaverum_family.credit_charges WHERE request_id='10000000-0000-4000-8000-000000000001')<>1 THEN RAISE EXCEPTION 'idempotency failed'; END IF;
  BEGIN PERFORM scholaverum_family.charge_credit(member,g,'10000000-0000-4000-8000-000000000001','individual',8); RAISE EXCEPTION 'expected denial'; EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'FAMILY_CHARGE_CONFLICT' THEN RAISE; END IF; END;
  BEGIN PERFORM scholaverum_family.charge_credit(member,g,'10000000-0000-4000-8000-000000000002','individual',2); RAISE EXCEPTION 'expected denial'; EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'FAMILY_INDIVIDUAL_LIMIT' THEN RAISE; END IF; END;
  PERFORM scholaverum_family.charge_credit(member,g,'10000000-0000-4000-8000-000000000003','shared',2);
  PERFORM scholaverum_family.charge_credit(owner,g,'10000000-0000-4000-8000-000000000004','shared',3);
  IF (scholaverum_family.read_credit_summary(member)->>'individualRemaining')::int<>1 OR scholaverum_family.read_credit_summary(member) ? 'allocations' THEN RAISE EXCEPTION 'credit privacy or remaining limit'; END IF;
  IF (scholaverum_family.read_credit_summary(owner)->>'sharedPoolRemaining')::int<>0 OR NOT (scholaverum_family.read_credit_summary(owner) ? 'allocations') THEN RAISE EXCEPTION 'manager aggregate missing'; END IF;
  BEGIN PERFORM scholaverum_family.set_shared_cap(owner,g,member,1); RAISE EXCEPTION 'expected denial'; EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'FAMILY_POOL_LIMIT' THEN RAISE; END IF; END;
  PERFORM scholaverum_family.remove_member(member,g,member);
  PERFORM scholaverum_family.issue_invite(owner,g,repeat('6',64),'credit19@example.test');
  PERFORM scholaverum_family.accept_invite('00000000-0000-4000-8000-000000000019','credit19@example.test',repeat('6',64),true);
  BEGIN PERFORM scholaverum_family.set_shared_cap(owner,g,'00000000-0000-4000-8000-000000000019',1); RAISE EXCEPTION 'expected denial'; EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'FAMILY_POOL_LIMIT' THEN RAISE; END IF; END;
  BEGIN PERFORM scholaverum_family.charge_credit('00000000-0000-4000-8000-000000000019',g,'10000000-0000-4000-8000-000000000005','individual',2); RAISE EXCEPTION 'expected denial'; EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'FAMILY_INDIVIDUAL_LIMIT' THEN RAISE; END IF; END;
  PERFORM scholaverum_family.charge_credit('00000000-0000-4000-8000-000000000019',g,'10000000-0000-4000-8000-000000000005','individual',1);
  BEGIN PERFORM scholaverum_family.charge_credit(member,g,'10000000-0000-4000-8000-000000000006','individual',1); RAISE EXCEPTION 'expected denial'; EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'FAMILY_ACCESS_REQUIRED' THEN RAISE; END IF; END;
  -- A changed overlapping period or canceled membership never silently creates budget.
  UPDATE scholaverum_family.entitlements SET period_start=period_start+interval '1 minute' WHERE owner_id=owner;
  BEGIN PERFORM scholaverum_family.open_credit_period(g,10,5); RAISE EXCEPTION 'expected denial'; EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'FAMILY_PERIOD_RECONCILIATION_REQUIRED' THEN RAISE; END IF; END;
  UPDATE scholaverum_family.entitlements SET period_start=period, status='canceled' WHERE owner_id=owner;
  BEGIN PERFORM scholaverum_family.charge_credit(owner,g,'10000000-0000-4000-8000-000000000007','individual',1); RAISE EXCEPTION 'expected denial'; EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'FAMILY_ACCESS_REQUIRED' THEN RAISE; END IF; END;
  SELECT id INTO h FROM scholaverum_family.groups WHERE owner_id='00000000-0000-4000-8000-000000000020';
  PERFORM scholaverum_family.open_credit_period(h,10,0);
  BEGIN PERFORM scholaverum_family.charge_credit('00000000-0000-4000-8000-000000000020',h,'10000000-0000-4000-8000-000000000001','individual',9); RAISE EXCEPTION 'expected denial'; EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'FAMILY_CHARGE_CONFLICT' THEN RAISE; END IF; END;
  PERFORM scholaverum_family.charge_credit('00000000-0000-4000-8000-000000000020',h,'10000000-0000-4000-8000-000000000008','individual',9);
  SELECT id INTO h FROM scholaverum_family.groups WHERE owner_id='00000000-0000-4000-8000-000000000021';
  PERFORM scholaverum_family.open_credit_period(h,10,0);
END $$;
RESET ROLE;
