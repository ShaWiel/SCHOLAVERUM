-- Synthetic sandbox-only payment proofs. The trusted API adapter is tested
-- separately with mock provider records; no real payment or customer appears.
SET ROLE service_role;
DO $$
DECLARE u uuid:='00000000-0000-4000-8000-000000000024'; u2 uuid:='00000000-0000-4000-8000-000000000025';
  pri text:='pri_'||repeat('a',26); pri2 text:='pri_'||repeat('b',26);
  txn text:='txn_'||repeat('a',26); txn2 text:='txn_'||repeat('b',26);
  sub text:='sub_'||repeat('a',26); sub2 text:='sub_'||repeat('b',26);
  ctm text:='ctm_'||repeat('a',26); ctm2 text:='ctm_'||repeat('b',26);
  t timestamptz:=clock_timestamp()-interval '1 day'; t2 timestamptz:=t+interval '1 month'; t3 timestamptz:=t2+interval '1 month';
  x jsonb; i uuid; i2 uuid; r text; n int;
BEGIN
  IF scholaverum_family.read_purchase_status((SELECT user_id FROM scholaverum_family.memberships WHERE seat>1 LIMIT 1))<>jsonb_build_object('phase','member') THEN RAISE EXCEPTION 'member billing projection'; END IF;
  IF scholaverum_family.read_purchase_status(u)<>jsonb_build_object('phase','available') THEN RAISE EXCEPTION 'new purchase status'; END IF;
  x:=scholaverum_family.new_checkout_intent(u,'family',pri,3999,true);
  IF x->>'created'<>'true' THEN RAISE EXCEPTION 'new checkout not created'; END IF;
  i:=(x->>'id')::uuid;
  IF scholaverum_family.read_purchase_status(u)<>jsonb_build_object('phase','pending','plan','family') THEN RAISE EXCEPTION 'pending projection'; END IF;
  x:=scholaverum_family.new_checkout_intent(u,'family',pri,3999,true);
  IF x->>'created'<>'false' OR x->>'id'<>i::text THEN RAISE EXCEPTION 'duplicate checkout not reused'; END IF;
  BEGIN
    PERFORM scholaverum_family.new_checkout_intent(u,'family_plus',pri2,5499,true);
    RAISE EXCEPTION 'changed SKU accepted';
  EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'FAMILY_CHECKOUT_PENDING' THEN RAISE; END IF; END;
  BEGIN
    PERFORM scholaverum_family.new_checkout_intent(u2,'family_plus',pri2,5499,false);
    RAISE EXCEPTION 'ineligible checkout accepted';
  EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'FAMILY_CHECKOUT_DENIED' THEN RAISE; END IF; END;
  PERFORM scholaverum_family.bind_checkout_transaction(u,i,txn);
  PERFORM scholaverum_family.bind_checkout_transaction(u,i,txn);
  IF scholaverum_family.read_purchase_status(u)<>jsonb_build_object('phase','resume','plan','family') THEN RAISE EXCEPTION 'resume projection'; END IF;
  IF (scholaverum_family.lookup_checkout_intent(txn)->>'id')<>i::text THEN RAISE EXCEPTION 'checkout lookup'; END IF;
  BEGIN
    PERFORM scholaverum_family.bind_checkout_transaction(u,i,txn2);
    RAISE EXCEPTION 'transaction overwrite accepted';
  EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'FAMILY_CHECKOUT_DENIED' THEN RAISE; END IF; END;
  r:=scholaverum_family.apply_subscription_state('evt_'||repeat('a',26),t,sub,ctm,'active',t,pri,'family');
  IF r<>'unbound' OR EXISTS(SELECT 1 FROM scholaverum_family.entitlements WHERE owner_id=u) THEN RAISE EXCEPTION 'unpaid active state granted'; END IF;
  r:=scholaverum_family.apply_paid_period('evt_'||repeat('b',26),t,i,txn,sub,ctm,pri,'family',3999,t,t2,t);
  IF r<>'applied' OR scholaverum_family.active_plan(u)<>'family' THEN RAISE EXCEPTION 'paid initial period missing'; END IF;
  IF scholaverum_family.read_purchase_status(u)<>jsonb_build_object('phase','setup_ready','plan','family','periodEnd',t2) THEN RAISE EXCEPTION 'paid setup projection'; END IF;
  PERFORM scholaverum_family.create_group(u,true,true);
  IF scholaverum_family.read_purchase_status(u)<>jsonb_build_object('phase','active','plan','family','periodEnd',t2) THEN RAISE EXCEPTION 'verified manager projection'; END IF;
  r:=scholaverum_family.apply_paid_period('evt_'||repeat('b',26),t,i,txn,sub,ctm,pri,'family',3999,t,t2,t);
  IF r<>'duplicate' THEN RAISE EXCEPTION 'duplicate event'; END IF;
  r:=scholaverum_family.apply_paid_period('evt_'||repeat('c',26),t,i,txn,sub,ctm,pri,'family',3999,t,t2,t);
  IF r<>'applied' OR (SELECT count(*) FROM scholaverum_family.billing_period_proofs WHERE subscription_id=sub)<>1 THEN RAISE EXCEPTION 'duplicate paid period'; END IF;
  BEGIN
    PERFORM scholaverum_family.apply_paid_period('evt_'||repeat('d',26),t,i,txn2,sub,ctm,pri,'family',3999,t,t2,t);
    RAISE EXCEPTION 'duplicate invoice accepted';
  EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'FAMILY_PAYMENT_CONFLICT' THEN RAISE; END IF; END;
  r:=scholaverum_family.apply_subscription_state('evt_'||repeat('e',26),t+interval '1 second',sub,ctm,'active',t+interval '1 second',pri,'family');
  IF r<>'unpaid' OR (SELECT period_end FROM scholaverum_family.entitlements WHERE owner_id=u)<>t2 THEN RAISE EXCEPTION 'subscription state extended payment'; END IF;
  r:=scholaverum_family.apply_subscription_state('evt_'||repeat('f',26),t+interval '2 seconds',sub,ctm,'past_due',t+interval '2 seconds',pri,'family');
  IF r<>'applied' OR (SELECT status FROM scholaverum_family.entitlements WHERE owner_id=u)<>'past_due' THEN RAISE EXCEPTION 'past due did not suspend'; END IF;
  r:=scholaverum_family.apply_paid_period('evt_'||repeat('g',26),t,i,txn,sub,ctm,pri,'family',3999,t,t2,t);
  IF r<>'stale' OR (SELECT status FROM scholaverum_family.entitlements WHERE owner_id=u)<>'past_due' THEN RAISE EXCEPTION 'stale grant restored'; END IF;
  r:=scholaverum_family.apply_paid_period('evt_'||repeat('h',26),t2,i,txn2,sub,ctm,pri,'family',3999,t2,t3,t2);
  IF r<>'applied' OR (SELECT period_end FROM scholaverum_family.entitlements WHERE owner_id=u)<>t3 THEN RAISE EXCEPTION 'verified renewal failed'; END IF;
  r:=scholaverum_family.apply_subscription_state('evt_'||repeat('i',26),t2,sub,ctm,'canceled',t2,pri,'family');
  IF r<>'applied' OR (SELECT status FROM scholaverum_family.entitlements WHERE owner_id=u)<>'canceled' THEN RAISE EXCEPTION 'cancel did not suspend'; END IF;
  r:=scholaverum_family.apply_paid_period('evt_'||repeat('j',26),t2,i,txn2,sub,ctm,pri,'family',3999,t2,t3,t2);
  IF r<>'stale' THEN RAISE EXCEPTION 'same-time stale paid proof restored'; END IF;
  r:=scholaverum_family.hold_billing_adjustment('evt_'||repeat('k',26),t2,'adj_'||repeat('a',26),txn2,sub,'refund');
  IF r<>'held' OR (SELECT status FROM scholaverum_family.entitlements WHERE owner_id=u)<>'inactive' THEN RAISE EXCEPTION 'refund did not hold'; END IF;
  IF scholaverum_family.read_purchase_status(u)<>jsonb_build_object('phase','review','plan','family') THEN RAISE EXCEPTION 'review projection'; END IF;
  r:=scholaverum_family.apply_paid_period('evt_'||repeat('l',26),t2,i,txn2,sub,ctm,pri,'family',3999,t2,t3,t2+interval '1 second');
  IF r<>'held' OR (scholaverum_family.lookup_billing_binding(sub)->>'reviewRequired')<>'true' THEN RAISE EXCEPTION 'refund replay restored payment'; END IF;
  -- Refund before delivery of the completed transaction.
  x:=scholaverum_family.new_checkout_intent(u2,'family_plus',pri2,5499,true); i2:=(x->>'id')::uuid;
  PERFORM scholaverum_family.bind_checkout_transaction(u2,i2,'txn_'||repeat('c',26));
  r:=scholaverum_family.hold_billing_adjustment('evt_'||repeat('m',26),t,'adj_'||repeat('b',26),'txn_'||repeat('c',26),sub2,'chargeback');
  IF r<>'held' THEN RAISE EXCEPTION 'pre-payment refund not held'; END IF;
  IF scholaverum_family.read_purchase_status(u2)<>jsonb_build_object('phase','review','plan','family_plus') THEN RAISE EXCEPTION 'pre-payment review projection'; END IF;
  r:=scholaverum_family.apply_paid_period('evt_'||repeat('n',26),t,i2,'txn_'||repeat('c',26),sub2,ctm2,pri2,'family_plus',5499,t,t2,t);
  IF r<>'held' OR EXISTS(SELECT 1 FROM scholaverum_family.entitlements WHERE owner_id=u2) THEN RAISE EXCEPTION 'pre-payment hold bypassed'; END IF;
  BEGIN
    INSERT INTO scholaverum_family.memberships(user_id,group_id,seat)
      SELECT u2,id,5 FROM scholaverum_family.groups WHERE owner_id='00000000-0000-4000-8000-000000000011';
    RAISE EXCEPTION 'pending purchaser joined another group';
  EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'FAMILY_CHECKOUT_PENDING' THEN RAISE; END IF; END;
END $$;
RESET ROLE;
DO $$
DECLARE role_name text; obj text;
BEGIN
  FOREACH role_name IN ARRAY ARRAY['anon','authenticated'] LOOP
    FOREACH obj IN ARRAY ARRAY['checkout_intents','billing_bindings','billing_period_proofs','billing_holds','billing_receipts'] LOOP
      IF has_table_privilege(role_name,'scholaverum_family.'||obj,'SELECT,INSERT,UPDATE,DELETE') THEN RAISE EXCEPTION 'client billing table grant'; END IF;
    END LOOP;
    IF has_function_privilege(role_name,'scholaverum_family.read_purchase_status(uuid)','EXECUTE') OR has_function_privilege(role_name,'scholaverum_family.apply_paid_period(text,timestamptz,uuid,text,text,text,text,text,int,timestamptz,timestamptz,timestamptz)','EXECUTE') OR
       has_function_privilege(role_name,'scholaverum_family.new_checkout_intent(uuid,text,text,int,boolean)','EXECUTE') THEN RAISE EXCEPTION 'client billing function grant'; END IF;
  END LOOP;
  IF (SELECT count(*) FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='scholaverum_family' AND c.relname IN ('checkout_intents','billing_bindings','billing_period_proofs','billing_holds','billing_receipts') AND c.relrowsecurity)<>5 THEN RAISE EXCEPTION 'billing RLS missing'; END IF;
END $$;
