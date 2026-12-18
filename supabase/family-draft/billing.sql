-- SANDBOX-ONLY disposable family entitlement fixture. NOT a migration or live billing.
-- Does not modify legacy billing_subscriptions, credit_wallets, transactions or AI.
-- Server verifies Paddle signatures and retrieves authoritative provider entities
-- before calling these invoker-only functions. No browser access or live keys.
BEGIN;
CREATE TABLE scholaverum_family.checkout_intents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), owner_id uuid NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  environment text NOT NULL CHECK(environment='sandbox'), plan text NOT NULL CHECK(plan IN ('family','family_plus')),
  price_id text NOT NULL CHECK(price_id~'^pri_[a-z0-9]{26}$'), amount_cents int NOT NULL,
  transaction_id text UNIQUE CHECK(transaction_id~'^txn_[a-z0-9]{26}$'),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(), bound_at timestamptz,
  CHECK((plan='family' AND amount_cents=3999) OR (plan='family_plus' AND amount_cents=5499)), CHECK((transaction_id IS NULL)=(bound_at IS NULL))
);
CREATE TABLE scholaverum_family.billing_bindings (
  subscription_id text PRIMARY KEY CHECK(subscription_id~'^sub_[a-z0-9]{26}$'), owner_id uuid NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  intent_id uuid NOT NULL UNIQUE REFERENCES scholaverum_family.checkout_intents(id) ON DELETE CASCADE,
  customer_id text NOT NULL CHECK(customer_id~'^ctm_[a-z0-9]{26}$'), price_id text NOT NULL CHECK(price_id~'^pri_[a-z0-9]{26}$'),
  plan text NOT NULL CHECK(plan IN ('family','family_plus')),
  last_subscription_at timestamptz NOT NULL, provider_status text NOT NULL CHECK(provider_status IN ('active','past_due','paused','canceled','trialing','inactive')),
  review_required boolean NOT NULL DEFAULT false
);
CREATE TABLE scholaverum_family.billing_period_proofs (
  subscription_id text NOT NULL REFERENCES scholaverum_family.billing_bindings(subscription_id) ON DELETE CASCADE,
  period_start timestamptz NOT NULL, period_end timestamptz NOT NULL CHECK(period_end>period_start),
  transaction_id text NOT NULL UNIQUE CHECK(transaction_id~'^txn_[a-z0-9]{26}$'),
  amount_cents int NOT NULL CHECK(amount_cents IN (3999,5499)),
  PRIMARY KEY(subscription_id,period_start)
);
CREATE TABLE scholaverum_family.billing_holds (
  adjustment_id text PRIMARY KEY CHECK(adjustment_id~'^adj_[a-z0-9]{26}$'),
  transaction_id text NOT NULL CHECK(transaction_id~'^txn_[a-z0-9]{26}$'), subscription_id text NOT NULL CHECK(subscription_id~'^sub_[a-z0-9]{26}$'),
  reason text NOT NULL CHECK(reason IN ('refund','chargeback','chargeback_warning','credit')),
  recorded_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX family_billing_holds_subscription ON scholaverum_family.billing_holds(subscription_id);
CREATE TABLE scholaverum_family.billing_receipts (
  event_id text PRIMARY KEY CHECK(event_id~'^evt_[a-z0-9]{26}$'), event_type text NOT NULL CHECK(length(event_type)<=60),
  occurred_at timestamptz NOT NULL, outcome text NOT NULL CHECK(outcome IN ('applied','stale','held','unpaid','unbound')),
  recorded_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
ALTER TABLE scholaverum_family.checkout_intents ENABLE ROW LEVEL SECURITY;
ALTER TABLE scholaverum_family.billing_bindings ENABLE ROW LEVEL SECURITY;
ALTER TABLE scholaverum_family.billing_period_proofs ENABLE ROW LEVEL SECURITY;
ALTER TABLE scholaverum_family.billing_holds ENABLE ROW LEVEL SECURITY;
ALTER TABLE scholaverum_family.billing_receipts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE scholaverum_family.checkout_intents,scholaverum_family.billing_bindings,scholaverum_family.billing_period_proofs,scholaverum_family.billing_holds,scholaverum_family.billing_receipts FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT,UPDATE,DELETE ON TABLE scholaverum_family.checkout_intents,scholaverum_family.billing_bindings,scholaverum_family.billing_period_proofs,scholaverum_family.billing_holds,scholaverum_family.billing_receipts TO service_role;

-- Serialize joining another household with creating a payment intent. A pending
-- or completed owner intent is never silently converted to a member seat.
CREATE FUNCTION scholaverum_family.protect_billing_membership() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
BEGIN
  IF NEW.seat<>1 THEN
    PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('family-owner:'||NEW.user_id::text,0));
    IF EXISTS(SELECT 1 FROM scholaverum_family.checkout_intents WHERE owner_id=NEW.user_id) THEN RAISE EXCEPTION 'FAMILY_CHECKOUT_PENDING'; END IF;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER protect_billing_membership BEFORE INSERT ON scholaverum_family.memberships FOR EACH ROW EXECUTE FUNCTION scholaverum_family.protect_billing_membership();
REVOKE ALL ON FUNCTION scholaverum_family.protect_billing_membership() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION scholaverum_family.protect_billing_membership() TO service_role;

-- Only one unreconciled purchase intent per account. Failed provider calls must be
-- reconciled, not blindly retried and potentially charged twice. Existing personal
-- paid accounts are screened by the trusted purchase-eligibility adapter first.
CREATE FUNCTION scholaverum_family.new_checkout_intent(p_owner uuid,p_plan text,p_price text,p_amount int,p_eligible boolean) RETURNS jsonb
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE i scholaverum_family.checkout_intents%ROWTYPE;
BEGIN
  IF p_owner IS NULL OR p_eligible IS DISTINCT FROM true OR p_plan IS NULL OR p_plan NOT IN ('family','family_plus') OR p_price IS NULL OR p_price!~'^pri_[a-z0-9]{26}$' OR p_amount IS DISTINCT FROM (CASE WHEN p_plan='family' THEN 3999 ELSE 5499 END) THEN RAISE EXCEPTION 'FAMILY_CHECKOUT_DENIED'; END IF;
  PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('family-owner:'||p_owner::text,0));
  IF EXISTS(SELECT 1 FROM scholaverum_family.memberships WHERE user_id=p_owner) OR EXISTS(SELECT 1 FROM scholaverum_family.entitlements WHERE owner_id=p_owner AND status='active' AND period_end>clock_timestamp()) THEN RAISE EXCEPTION 'FAMILY_CHECKOUT_DENIED'; END IF;
  SELECT * INTO i FROM scholaverum_family.checkout_intents WHERE owner_id=p_owner;
  IF FOUND THEN
    IF i.plan<>p_plan OR i.price_id<>p_price THEN RAISE EXCEPTION 'FAMILY_CHECKOUT_PENDING'; END IF;
    RETURN jsonb_build_object('id',i.id,'created',false,'transactionId',i.transaction_id);
  END IF;
  INSERT INTO scholaverum_family.checkout_intents(owner_id,environment,plan,price_id,amount_cents) VALUES(p_owner,'sandbox',p_plan,p_price,p_amount) RETURNING * INTO i;
  RETURN jsonb_build_object('id',i.id,'created',true);
END $$;
CREATE FUNCTION scholaverum_family.bind_checkout_transaction(p_owner uuid,p_intent uuid,p_transaction text) RETURNS boolean
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE i scholaverum_family.checkout_intents%ROWTYPE;
BEGIN
  SELECT * INTO i FROM scholaverum_family.checkout_intents WHERE id=p_intent AND owner_id=p_owner FOR UPDATE;
  IF NOT FOUND OR p_transaction IS NULL OR p_transaction!~'^txn_[a-z0-9]{26}$' OR (i.transaction_id IS NOT NULL AND i.transaction_id<>p_transaction) THEN RAISE EXCEPTION 'FAMILY_CHECKOUT_DENIED'; END IF;
  IF i.transaction_id IS NULL THEN UPDATE scholaverum_family.checkout_intents SET transaction_id=p_transaction,bound_at=clock_timestamp() WHERE id=p_intent; END IF;
  RETURN true;
END $$;
CREATE FUNCTION scholaverum_family.lookup_billing_binding(p_subscription text) RETURNS jsonb
LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $$
  SELECT jsonb_build_object('ownerId',owner_id,'intentId',intent_id,'customerId',customer_id,'plan',plan,'priceId',price_id,'reviewRequired',review_required) FROM scholaverum_family.billing_bindings WHERE subscription_id=p_subscription
$$;
CREATE FUNCTION scholaverum_family.lookup_checkout_intent(p_transaction text) RETURNS jsonb
LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $$
  SELECT jsonb_build_object('id',id,'ownerId',owner_id,'plan',plan,'priceId',price_id,'amountCents',amount_cents) FROM scholaverum_family.checkout_intents WHERE transaction_id=p_transaction
$$;

-- Server-proven completed transaction + matching active subscription period.
-- Lock by subscription, then bind the original server-created checkout transaction.
-- A subscription event alone must never mint or renew a paid period.
CREATE FUNCTION scholaverum_family.apply_paid_period(p_event text,p_at timestamptz,p_intent uuid,p_transaction text,p_subscription text,p_customer text,p_price text,p_plan text,p_amount int,p_start timestamptz,p_end timestamptz,p_subscription_at timestamptz) RETURNS text
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE b scholaverum_family.billing_bindings%ROWTYPE; i scholaverum_family.checkout_intents%ROWTYPE; old scholaverum_family.entitlements%ROWTYPE; proof scholaverum_family.billing_period_proofs%ROWTYPE; result text:='applied';
BEGIN
  IF p_event IS NULL OR p_event!~'^evt_[a-z0-9]{26}$' OR p_at IS NULL OR p_intent IS NULL OR p_transaction IS NULL OR p_transaction!~'^txn_[a-z0-9]{26}$' OR p_subscription IS NULL OR p_subscription!~'^sub_[a-z0-9]{26}$' OR p_customer IS NULL OR p_customer!~'^ctm_[a-z0-9]{26}$' OR p_price IS NULL OR p_price!~'^pri_[a-z0-9]{26}$' OR p_plan IS NULL OR p_plan NOT IN ('family','family_plus') OR p_amount IS DISTINCT FROM (CASE WHEN p_plan='family' THEN 3999 ELSE 5499 END) OR p_start IS NULL OR p_end IS NULL OR p_end<=p_start OR p_subscription_at IS NULL THEN RAISE EXCEPTION 'FAMILY_PAYMENT_INVALID'; END IF;
  PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('family-sub:'||p_subscription,0));
  IF EXISTS(SELECT 1 FROM scholaverum_family.billing_receipts WHERE event_id=p_event) THEN RETURN 'duplicate'; END IF;
  SELECT * INTO i FROM scholaverum_family.checkout_intents WHERE id=p_intent FOR UPDATE;
  IF NOT FOUND OR i.price_id<>p_price OR i.plan<>p_plan OR i.amount_cents<>p_amount OR i.transaction_id IS NULL THEN RAISE EXCEPTION 'FAMILY_PAYMENT_INVALID'; END IF;
  SELECT * INTO b FROM scholaverum_family.billing_bindings WHERE subscription_id=p_subscription FOR UPDATE;
  IF NOT FOUND THEN
    IF i.transaction_id<>p_transaction OR EXISTS(SELECT 1 FROM scholaverum_family.billing_bindings WHERE owner_id=i.owner_id OR intent_id=i.id) OR EXISTS(SELECT 1 FROM scholaverum_family.entitlements WHERE owner_id=i.owner_id) THEN RAISE EXCEPTION 'FAMILY_PAYMENT_INVALID'; END IF;
    INSERT INTO scholaverum_family.billing_bindings(subscription_id,owner_id,intent_id,customer_id,price_id,plan,last_subscription_at,provider_status) VALUES(p_subscription,i.owner_id,i.id,p_customer,p_price,p_plan,p_subscription_at,'active') RETURNING * INTO b;
  ELSIF b.intent_id<>i.id OR b.owner_id<>i.owner_id OR b.customer_id<>p_customer OR b.price_id<>p_price OR b.plan<>p_plan THEN RAISE EXCEPTION 'FAMILY_PAYMENT_INVALID';
  END IF;
  SELECT * INTO old FROM scholaverum_family.entitlements WHERE owner_id=b.owner_id FOR UPDATE;
  IF b.review_required OR EXISTS(SELECT 1 FROM scholaverum_family.billing_holds WHERE subscription_id=p_subscription OR transaction_id=p_transaction) THEN
    UPDATE scholaverum_family.billing_bindings SET review_required=true WHERE subscription_id=p_subscription;
    UPDATE scholaverum_family.entitlements SET status='inactive' WHERE owner_id=b.owner_id AND provider_subscription_id=p_subscription;
    result:='held';
  ELSIF p_subscription_at<b.last_subscription_at OR (p_subscription_at=b.last_subscription_at AND b.provider_status<>'active') OR (old.owner_id IS NOT NULL AND p_start<old.period_start) THEN result:='stale';
  ELSE
    SELECT * INTO proof FROM scholaverum_family.billing_period_proofs WHERE subscription_id=p_subscription AND period_start=p_start;
    IF FOUND AND (proof.transaction_id<>p_transaction OR proof.period_end<>p_end OR proof.amount_cents<>p_amount) THEN RAISE EXCEPTION 'FAMILY_PAYMENT_CONFLICT'; END IF;
    IF EXISTS(SELECT 1 FROM scholaverum_family.billing_period_proofs WHERE subscription_id=p_subscription AND period_start<>p_start AND period_start<p_end AND period_end>p_start) THEN RAISE EXCEPTION 'FAMILY_PAYMENT_CONFLICT'; END IF;
    INSERT INTO scholaverum_family.billing_period_proofs(subscription_id,period_start,period_end,transaction_id,amount_cents) VALUES(p_subscription,p_start,p_end,p_transaction,p_amount) ON CONFLICT(subscription_id,period_start) DO NOTHING;
    UPDATE scholaverum_family.billing_bindings SET last_subscription_at=p_subscription_at,provider_status='active' WHERE subscription_id=p_subscription;
    INSERT INTO scholaverum_family.entitlements(owner_id,provider_subscription_id,plan,status,period_start,period_end,provider_event_at,provider_event_id) VALUES(b.owner_id,p_subscription,p_plan,'active',p_start,p_end,p_at,p_event)
      ON CONFLICT(owner_id) DO UPDATE SET status='active',period_start=EXCLUDED.period_start,period_end=EXCLUDED.period_end,provider_event_at=EXCLUDED.provider_event_at,provider_event_id=EXCLUDED.provider_event_id WHERE scholaverum_family.entitlements.provider_subscription_id=EXCLUDED.provider_subscription_id;
  END IF;
  INSERT INTO scholaverum_family.billing_receipts(event_id,event_type,occurred_at,outcome) VALUES(p_event,'transaction.completed',p_at,result);
  RETURN result;
END $$;

-- A fresh, verified provider state may revoke access, but cannot extend it. An
-- active subscription with a newer unpaid billing period leaves the prior paid
-- period unchanged; a paused/canceled/past_due state revokes the existing access.
CREATE FUNCTION scholaverum_family.apply_subscription_state(p_event text,p_at timestamptz,p_subscription text,p_customer text,p_status text,p_subscription_at timestamptz,p_price text,p_plan text) RETURNS text
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE b scholaverum_family.billing_bindings%ROWTYPE; result text;
BEGIN
  IF p_event IS NULL OR p_event!~'^evt_[a-z0-9]{26}$' OR p_at IS NULL OR p_subscription IS NULL OR p_subscription!~'^sub_[a-z0-9]{26}$' OR p_subscription_at IS NULL OR p_status IS NULL OR p_status NOT IN ('active','past_due','paused','canceled','trialing','inactive') THEN RAISE EXCEPTION 'FAMILY_PAYMENT_INVALID'; END IF;
  PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('family-sub:'||p_subscription,0));
  IF EXISTS(SELECT 1 FROM scholaverum_family.billing_receipts WHERE event_id=p_event) THEN RETURN 'duplicate'; END IF;
  SELECT * INTO b FROM scholaverum_family.billing_bindings WHERE subscription_id=p_subscription FOR UPDATE;
  IF NOT FOUND THEN RETURN 'unbound'; END IF; -- no grant; transaction proof may arrive later
  IF b.customer_id IS DISTINCT FROM p_customer THEN RAISE EXCEPTION 'FAMILY_PAYMENT_INVALID'; END IF;
  IF p_subscription_at<b.last_subscription_at THEN result:='stale';
  ELSIF b.review_required OR b.price_id IS DISTINCT FROM p_price OR b.plan IS DISTINCT FROM p_plan THEN
    UPDATE scholaverum_family.billing_bindings SET review_required=true,last_subscription_at=GREATEST(last_subscription_at,p_subscription_at),provider_status='inactive' WHERE subscription_id=p_subscription;
    UPDATE scholaverum_family.entitlements SET status='inactive' WHERE owner_id=b.owner_id AND provider_subscription_id=p_subscription;
    result:='held';
  ELSIF p_status='active' THEN
    -- Equal-timestamp conflicting active state cannot silently override revocation.
    IF p_subscription_at=b.last_subscription_at AND b.provider_status<>'active' THEN result:='stale';
    ELSE UPDATE scholaverum_family.billing_bindings SET last_subscription_at=p_subscription_at,provider_status='active' WHERE subscription_id=p_subscription; result:='unpaid'; END IF;
  ELSE
    UPDATE scholaverum_family.billing_bindings SET last_subscription_at=p_subscription_at,provider_status=p_status WHERE subscription_id=p_subscription;
    UPDATE scholaverum_family.entitlements SET status=CASE WHEN p_status IN ('past_due','paused','canceled') THEN p_status ELSE 'inactive' END WHERE owner_id=b.owner_id AND provider_subscription_id=p_subscription;
    result:='applied';
  END IF;
  INSERT INTO scholaverum_family.billing_receipts(event_id,event_type,occurred_at,outcome) VALUES(p_event,'subscription.state',p_at,result);
  RETURN result;
END $$;
-- Verified refund/dispute/credit adjustment: fail closed for Family only. Hold is
-- independent of event ordering and survives paid-event replay. Reversal requires
-- separate financial review, not an automatic re-grant.
CREATE FUNCTION scholaverum_family.hold_billing_adjustment(p_event text,p_at timestamptz,p_adjustment text,p_transaction text,p_subscription text,p_reason text) RETURNS text
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE b scholaverum_family.billing_bindings%ROWTYPE; h scholaverum_family.billing_holds%ROWTYPE;
BEGIN
  IF p_event IS NULL OR p_event!~'^evt_[a-z0-9]{26}$' OR p_at IS NULL OR p_adjustment IS NULL OR p_adjustment!~'^adj_[a-z0-9]{26}$' OR p_transaction IS NULL OR p_transaction!~'^txn_[a-z0-9]{26}$' OR p_subscription IS NULL OR p_subscription!~'^sub_[a-z0-9]{26}$' OR p_reason IS NULL OR p_reason NOT IN ('refund','chargeback','chargeback_warning','credit') THEN RAISE EXCEPTION 'FAMILY_PAYMENT_INVALID'; END IF;
  PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('family-sub:'||p_subscription,0));
  IF EXISTS(SELECT 1 FROM scholaverum_family.billing_receipts WHERE event_id=p_event) THEN RETURN 'duplicate'; END IF;
  INSERT INTO scholaverum_family.billing_holds(adjustment_id,transaction_id,subscription_id,reason) VALUES(p_adjustment,p_transaction,p_subscription,p_reason) ON CONFLICT(adjustment_id) DO NOTHING;
  SELECT * INTO h FROM scholaverum_family.billing_holds WHERE adjustment_id=p_adjustment;
  IF h.transaction_id<>p_transaction OR h.subscription_id<>p_subscription OR h.reason<>p_reason THEN RAISE EXCEPTION 'FAMILY_PAYMENT_CONFLICT'; END IF;
  SELECT * INTO b FROM scholaverum_family.billing_bindings WHERE subscription_id=p_subscription FOR UPDATE;
  IF FOUND THEN UPDATE scholaverum_family.billing_bindings SET review_required=true WHERE subscription_id=p_subscription; UPDATE scholaverum_family.entitlements SET status='inactive' WHERE owner_id=b.owner_id AND provider_subscription_id=p_subscription; END IF;
  INSERT INTO scholaverum_family.billing_receipts(event_id,event_type,occurred_at,outcome) VALUES(p_event,'adjustment.hold',p_at,'held');
  RETURN 'held';
END $$;
REVOKE ALL ON FUNCTION scholaverum_family.new_checkout_intent(uuid,text,text,int,boolean),scholaverum_family.bind_checkout_transaction(uuid,uuid,text),scholaverum_family.lookup_billing_binding(text),scholaverum_family.lookup_checkout_intent(text),scholaverum_family.apply_paid_period(text,timestamptz,uuid,text,text,text,text,text,int,timestamptz,timestamptz,timestamptz),scholaverum_family.apply_subscription_state(text,timestamptz,text,text,text,timestamptz,text,text),scholaverum_family.hold_billing_adjustment(text,timestamptz,text,text,text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION scholaverum_family.new_checkout_intent(uuid,text,text,int,boolean),scholaverum_family.bind_checkout_transaction(uuid,uuid,text),scholaverum_family.lookup_billing_binding(text),scholaverum_family.lookup_checkout_intent(text),scholaverum_family.apply_paid_period(text,timestamptz,uuid,text,text,text,text,text,int,timestamptz,timestamptz,timestamptz),scholaverum_family.apply_subscription_state(text,timestamptz,text,text,text,timestamptz,text,text),scholaverum_family.hold_billing_adjustment(text,timestamptz,text,text,text,text) TO service_role;
-- Owner-only projection for a private authenticated status request. No provider IDs,
-- payment instruments, customer data, private member data, or intent credentials.
CREATE FUNCTION scholaverum_family.read_purchase_status(p_actor uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path='' AS $$
DECLARE i scholaverum_family.checkout_intents%ROWTYPE; b scholaverum_family.billing_bindings%ROWTYPE; e scholaverum_family.entitlements%ROWTYPE; v_seat smallint;
BEGIN
  IF p_actor IS NULL THEN RAISE EXCEPTION 'FAMILY_CHECKOUT_DENIED'; END IF;
  SELECT seat INTO v_seat FROM scholaverum_family.memberships WHERE user_id=p_actor;
  IF v_seat>1 THEN RETURN jsonb_build_object('phase','member'); END IF;
  SELECT * INTO i FROM scholaverum_family.checkout_intents WHERE owner_id=p_actor;
  IF NOT FOUND THEN
    IF v_seat=1 OR EXISTS(SELECT 1 FROM scholaverum_family.entitlements WHERE owner_id=p_actor) THEN RETURN jsonb_build_object('phase','unavailable'); END IF;
    RETURN jsonb_build_object('phase','available');
  END IF;
  SELECT * INTO b FROM scholaverum_family.billing_bindings WHERE intent_id=i.id;
  IF FOUND THEN
    SELECT * INTO e FROM scholaverum_family.entitlements WHERE owner_id=p_actor AND provider_subscription_id=b.subscription_id;
    IF b.review_required IS NOT TRUE AND b.provider_status='active' AND e.status='active' AND e.plan=i.plan AND e.period_start<=statement_timestamp() AND e.period_end>statement_timestamp() THEN
      RETURN jsonb_build_object('phase',CASE WHEN v_seat=1 THEN 'active' ELSE 'setup_ready' END,'plan',i.plan,'periodEnd',e.period_end);
    END IF;
    RETURN jsonb_build_object('phase','review','plan',i.plan);
  END IF;
  IF i.transaction_id IS NOT NULL AND EXISTS(SELECT 1 FROM scholaverum_family.billing_holds WHERE transaction_id=i.transaction_id) THEN RETURN jsonb_build_object('phase','review','plan',i.plan); END IF;
  RETURN jsonb_build_object('phase',CASE WHEN i.transaction_id IS NULL THEN 'pending' ELSE 'resume' END,'plan',i.plan);
END $$;
REVOKE ALL ON FUNCTION scholaverum_family.read_purchase_status(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION scholaverum_family.read_purchase_status(uuid) TO service_role;
COMMIT;
