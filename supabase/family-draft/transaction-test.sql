\set ON_ERROR_STOP on
-- Validate boundary independently of a browser or real billing event.
DO $$ BEGIN
  IF has_schema_privilege('authenticated','scholaverum_family','USAGE') OR has_schema_privilege('anon','scholaverum_family','USAGE') THEN RAISE EXCEPTION 'client schema exposed'; END IF;
  IF EXISTS(SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='scholaverum_family' AND c.relkind='r' AND (NOT c.relrowsecurity OR has_table_privilege('authenticated',c.oid,'SELECT') OR has_table_privilege('anon',c.oid,'INSERT'))) THEN RAISE EXCEPTION 'table grants or RLS unsafe'; END IF;
  IF EXISTS(SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='scholaverum_family' AND (p.prosecdef OR has_function_privilege('authenticated',p.oid,'EXECUTE') OR has_function_privilege('anon',p.oid,'EXECUTE'))) THEN RAISE EXCEPTION 'function grants unsafe'; END IF;
END $$;
SET ROLE authenticated;
DO $$ BEGIN BEGIN PERFORM count(*) FROM scholaverum_family.groups; RAISE EXCEPTION 'client could read family'; EXCEPTION WHEN insufficient_privilege THEN NULL; END; END $$;
RESET ROLE;
SET ROLE service_role;
INSERT INTO scholaverum_family.entitlements(owner_id,provider_subscription_id,plan,status,period_start,period_end,provider_event_at,provider_event_id)
SELECT ('00000000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,'test-only-sub-'||n,CASE WHEN n=11 THEN 'family_plus' ELSE 'family' END,'active',clock_timestamp()-interval '1 hour',clock_timestamp()+interval '30 days',clock_timestamp(),'test-event-'||n FROM unnest(ARRAY[1,10,11,20,21,22]) n;
DO $$
DECLARE g uuid; g2 uuid; inv uuid; item uuid; a uuid; n int;
BEGIN
  BEGIN PERFORM scholaverum_family.create_group('00000000-0000-4000-8000-000000000001',false,true); RAISE EXCEPTION 'expected denial'; EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'FAMILY_CREATION_NOT_ALLOWED' THEN RAISE; END IF; END;
  g:=scholaverum_family.create_group('00000000-0000-4000-8000-000000000001',true,true);
  g2:=scholaverum_family.create_group('00000000-0000-4000-8000-000000000010',true,true);
  FOR n IN 2..5 LOOP
    a:=('00000000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid;
    inv:=scholaverum_family.issue_invite('00000000-0000-4000-8000-000000000001',g,lpad(n::text,64,'a'),'member'||n||'@example.test');
    IF n=2 THEN
      BEGIN PERFORM scholaverum_family.accept_invite(a,'wrong@example.test',lpad(n::text,64,'a'),true); RAISE EXCEPTION 'expected denial'; EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'FAMILY_INVITE_NOT_ACCEPTED' THEN RAISE; END IF; END;
      BEGIN PERFORM scholaverum_family.accept_invite(a,'member2@example.test',lpad(n::text,64,'a'),false); RAISE EXCEPTION 'expected denial'; EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'FAMILY_INVITE_NOT_ACCEPTED' THEN RAISE; END IF; END;
    END IF;
    PERFORM scholaverum_family.accept_invite(a,'member'||n||'@example.test',lpad(n::text,64,'a'),true);
  END LOOP;
  IF (SELECT count(*) FROM scholaverum_family.memberships WHERE group_id=g)<>5 OR (SELECT initial_admissions FROM scholaverum_family.groups WHERE id=g)<>4 THEN RAISE EXCEPTION 'seat invariant'; END IF;
  BEGIN PERFORM scholaverum_family.issue_invite('00000000-0000-4000-8000-000000000001',g,repeat('b',64),'member6@example.test'); RAISE EXCEPTION 'expected denial'; EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'FAMILY_FULL' THEN RAISE; END IF; END;
  BEGIN PERFORM scholaverum_family.remove_member('00000000-0000-4000-8000-000000000002',g,'00000000-0000-4000-8000-000000000003'); RAISE EXCEPTION 'expected denial'; EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'FAMILY_REMOVE_NOT_ALLOWED' THEN RAISE; END IF; END;
  PERFORM scholaverum_family.issue_invite('00000000-0000-4000-8000-000000000010',g2,repeat('c',64),'member2@example.test');
  BEGIN PERFORM scholaverum_family.accept_invite('00000000-0000-4000-8000-000000000002','member2@example.test',repeat('c',64),true); RAISE EXCEPTION 'expected denial'; EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'FAMILY_ALREADY_MEMBER' THEN RAISE; END IF; END;
  IF (SELECT consumed_at FROM scholaverum_family.invites WHERE digest=repeat('c',64)) IS NOT NULL THEN RAISE EXCEPTION 'failed accept consumed invite'; END IF;
  IF scholaverum_family.read_dashboard('00000000-0000-4000-8000-000000000002') ? 'memberIds' THEN RAISE EXCEPTION 'member saw roster'; END IF;
  IF scholaverum_family.read_dashboard('00000000-0000-4000-8000-000000000009') IS NOT NULL THEN RAISE EXCEPTION 'outsider saw family'; END IF;
  PERFORM scholaverum_family.set_analytics_consent('00000000-0000-4000-8000-000000000002',g,true);
  IF (scholaverum_family.read_dashboard('00000000-0000-4000-8000-000000000002')->>'ownAnalyticsConsent')::boolean IS DISTINCT FROM true THEN RAISE EXCEPTION 'consent missing'; END IF;
  item:=scholaverum_family.add_space_item('00000000-0000-4000-8000-000000000002',g,'note','Shared note','Only family copy',NULL,true);
  IF scholaverum_family.delete_space_item('00000000-0000-4000-8000-000000000003',g,item) THEN RAISE EXCEPTION 'unauthorized delete'; END IF;
  BEGIN PERFORM scholaverum_family.add_space_item('00000000-0000-4000-8000-000000000010',g,'note','Foreign','Not allowed',NULL,true); RAISE EXCEPTION 'expected denial'; EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'FAMILY_SHARE_NOT_ALLOWED' THEN RAISE; END IF; END;
  BEGIN PERFORM scholaverum_family.add_space_item('00000000-0000-4000-8000-000000000002',g,'project','Project','Not Plus',NULL,true); RAISE EXCEPTION 'expected denial'; EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'FAMILY_SHARE_NOT_ALLOWED' THEN RAISE; END IF; END;
  PERFORM scholaverum_family.remove_member('00000000-0000-4000-8000-000000000002',g,'00000000-0000-4000-8000-000000000002');
  IF (scholaverum_family.read_dashboard('00000000-0000-4000-8000-000000000001')->'memberSeats'->0) IS DISTINCT FROM jsonb_build_object('userId','00000000-0000-4000-8000-000000000003','seat',3) THEN RAISE EXCEPTION 'vacancy renumbered seat 3'; END IF;
  IF (scholaverum_family.read_dashboard('00000000-0000-4000-8000-000000000003')->>'ownSeat') IS DISTINCT FROM '3'
    OR scholaverum_family.read_dashboard('00000000-0000-4000-8000-000000000003') ? 'memberSeats' THEN RAISE EXCEPTION 'member seat privacy'; END IF;
  IF EXISTS(SELECT 1 FROM scholaverum_family.analytics_consent WHERE user_id='00000000-0000-4000-8000-000000000002') THEN RAISE EXCEPTION 'orphan consent'; END IF;
  IF EXISTS(SELECT 1 FROM scholaverum_family.space_items WHERE id=item) THEN RAISE EXCEPTION 'orphan family copy'; END IF;
  BEGIN PERFORM scholaverum_family.accept_invite('00000000-0000-4000-8000-000000000002','member2@example.test',lpad('2',64,'a'),true); RAISE EXCEPTION 'expected denial'; EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'FAMILY_INVITE_NOT_ACCEPTED' THEN RAISE; END IF; END;
  FOR n IN 6..7 LOOP
    a:=('00000000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid;
    PERFORM scholaverum_family.issue_invite('00000000-0000-4000-8000-000000000001',g,lpad(n::text,64,'a'),'member'||n||'@example.test');
    PERFORM scholaverum_family.accept_invite(a,'member'||n||'@example.test',lpad(n::text,64,'a'),true);
    PERFORM scholaverum_family.remove_member(a,g,a);
  END LOOP;
  PERFORM scholaverum_family.issue_invite('00000000-0000-4000-8000-000000000001',g,lpad('8',64,'a'),'member8@example.test');
  BEGIN PERFORM scholaverum_family.accept_invite('00000000-0000-4000-8000-000000000008','member8@example.test',lpad('8',64,'a'),true); RAISE EXCEPTION 'expected denial'; EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'FAMILY_REPLACEMENT_LIMIT' THEN RAISE; END IF; END;
  UPDATE scholaverum_family.replacements SET accepted_at=clock_timestamp()-interval '31 days' WHERE group_id=g;
  PERFORM scholaverum_family.accept_invite('00000000-0000-4000-8000-000000000008','member8@example.test',lpad('8',64,'a'),true);
  -- Expired, revoked, and canceled group invitations cannot admit seats.
  PERFORM scholaverum_family.issue_invite('00000000-0000-4000-8000-000000000010',g2,repeat('d',64),'member9@example.test');
  inv:=scholaverum_family.issue_invite('00000000-0000-4000-8000-000000000010',g2,repeat('e',64),'member9@example.test');
  PERFORM scholaverum_family.revoke_invite('00000000-0000-4000-8000-000000000010',g2,inv);
  BEGIN PERFORM scholaverum_family.accept_invite('00000000-0000-4000-8000-000000000009','member9@example.test',repeat('e',64),true); RAISE EXCEPTION 'expected denial'; EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'FAMILY_INVITE_NOT_ACCEPTED' THEN RAISE; END IF; END;
  UPDATE scholaverum_family.invites SET created_at=clock_timestamp()-interval '25 hours',expires_at=clock_timestamp()-interval '1 hour' WHERE digest=repeat('d',64);
  BEGIN PERFORM scholaverum_family.accept_invite('00000000-0000-4000-8000-000000000009','member9@example.test',repeat('d',64),true); RAISE EXCEPTION 'expected denial'; EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'FAMILY_INVITE_NOT_ACCEPTED' THEN RAISE; END IF; END;
  UPDATE scholaverum_family.entitlements SET status='canceled' WHERE owner_id='00000000-0000-4000-8000-000000000010';
  BEGIN PERFORM scholaverum_family.accept_invite('00000000-0000-4000-8000-000000000002','member2@example.test',repeat('c',64),true); RAISE EXCEPTION 'expected denial'; EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'FAMILY_ACCESS_REQUIRED' THEN RAISE; END IF; END;
  -- Cancellation cannot trap a member in a group.
  UPDATE scholaverum_family.entitlements SET status='canceled' WHERE owner_id='00000000-0000-4000-8000-000000000001';
  IF NOT scholaverum_family.remove_member('00000000-0000-4000-8000-000000000003',g,'00000000-0000-4000-8000-000000000003') THEN RAISE EXCEPTION 'canceled exit failed'; END IF;
  g2:=scholaverum_family.create_group('00000000-0000-4000-8000-000000000011',true,true);
  PERFORM scholaverum_family.add_space_item('00000000-0000-4000-8000-000000000011',g2,'project','Plus project','Shared copy',NULL,true);
END $$;
-- Create race fixtures: two pending invites for the last seat, and one user invited
-- by two distinct groups. The shell test starts two genuinely concurrent sessions.
DO $$ DECLARE g uuid; n int; a uuid; BEGIN
  g:=scholaverum_family.create_group('00000000-0000-4000-8000-000000000020',true,true);
  FOR n IN 12..14 LOOP
    a:=('00000000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid;
    PERFORM scholaverum_family.issue_invite('00000000-0000-4000-8000-000000000020',g,lpad(n::text,64,'b'),'race'||n||'@example.test');
    PERFORM scholaverum_family.accept_invite(a,'race'||n||'@example.test',lpad(n::text,64,'b'),true);
  END LOOP;
  PERFORM scholaverum_family.issue_invite('00000000-0000-4000-8000-000000000020',g,repeat('1',64),'race15@example.test');
  PERFORM scholaverum_family.issue_invite('00000000-0000-4000-8000-000000000020',g,repeat('2',64),'race16@example.test');
  g:=scholaverum_family.create_group('00000000-0000-4000-8000-000000000021',true,true);
  PERFORM scholaverum_family.issue_invite('00000000-0000-4000-8000-000000000021',g,repeat('3',64),'race17@example.test');
  g:=scholaverum_family.create_group('00000000-0000-4000-8000-000000000022',true,true);
  PERFORM scholaverum_family.issue_invite('00000000-0000-4000-8000-000000000022',g,repeat('4',64),'race17@example.test');
END $$;
RESET ROLE;
