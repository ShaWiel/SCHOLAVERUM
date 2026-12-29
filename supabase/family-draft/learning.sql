-- Disposable Family learning fixture, not a production migration.
-- Reuses the membership and paid-entitlement locks. Nothing reads private study data.
BEGIN;
CREATE TABLE scholaverum_family.learning_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id uuid NOT NULL,
  author_id uuid NOT NULL,
  kind text NOT NULL CHECK(kind IN ('library','schedule','goal','challenge','career','budget','language','workspace')),
  title text NOT NULL CHECK(length(btrim(title)) BETWEEN 1 AND 120),
  body text NOT NULL CHECK(length(body)<=5000),
  detail jsonb NOT NULL CHECK(jsonb_typeof(detail)='object' AND octet_length(detail::text)<=4000),
  due_at timestamptz,
  target integer CHECK(target BETWEEN 1 AND 1000),
  collaborative boolean NOT NULL DEFAULT false,
  revision int NOT NULL DEFAULT 1 CHECK(revision>0),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  UNIQUE(group_id,id),
  FOREIGN KEY(group_id,author_id) REFERENCES scholaverum_family.memberships(group_id,user_id) ON DELETE CASCADE
);
CREATE INDEX family_learning_group_updated ON scholaverum_family.learning_entries(group_id,updated_at DESC);
CREATE TABLE scholaverum_family.learning_progress (
  group_id uuid NOT NULL, entry_id uuid NOT NULL, user_id uuid NOT NULL,
  amount integer NOT NULL CHECK(amount BETWEEN 0 AND 1000),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY(entry_id,user_id),
  FOREIGN KEY(group_id,entry_id) REFERENCES scholaverum_family.learning_entries(group_id,id) ON DELETE CASCADE,
  FOREIGN KEY(group_id,user_id) REFERENCES scholaverum_family.memberships(group_id,user_id) ON DELETE CASCADE
);
-- Opt-in reminder for a shared schedule item. No messages sent by the fixture.
CREATE TABLE scholaverum_family.learning_reminders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), group_id uuid NOT NULL, entry_id uuid NOT NULL, user_id uuid NOT NULL,
  remind_at timestamptz NOT NULL, created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  claim_token uuid, claimed_at timestamptz, delivered_at timestamptz,
  UNIQUE(entry_id,user_id),
  FOREIGN KEY(group_id,entry_id) REFERENCES scholaverum_family.learning_entries(group_id,id) ON DELETE CASCADE,
  FOREIGN KEY(group_id,user_id) REFERENCES scholaverum_family.memberships(group_id,user_id) ON DELETE CASCADE
);
CREATE INDEX family_learning_reminders_due ON scholaverum_family.learning_reminders(remind_at);
ALTER TABLE scholaverum_family.learning_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE scholaverum_family.learning_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE scholaverum_family.learning_reminders ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE scholaverum_family.learning_entries,scholaverum_family.learning_progress,scholaverum_family.learning_reminders FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT,UPDATE,DELETE ON TABLE scholaverum_family.learning_entries,scholaverum_family.learning_progress,scholaverum_family.learning_reminders TO service_role;

CREATE FUNCTION scholaverum_family.learning_kind_allowed(p_kind text,p_plan text) RETURNS boolean
LANGUAGE sql IMMUTABLE SECURITY INVOKER SET search_path='' AS $$
 SELECT COALESCE(p_plan IN ('family','family_plus') AND (p_kind IN ('library','schedule','goal','challenge','career') OR (p_plan='family_plus' AND p_kind IN ('budget','language','workspace'))),false)
$$;
-- Strictly whitelist each kind's metadata. No private resource ID, remote upload or
-- account fields are accepted. Career notes and budget amounts are user-entered,
-- never represented as verified research or financial advice.
CREATE FUNCTION scholaverum_family.validate_learning_detail(p_kind text,p_detail jsonb) RETURNS boolean
LANGUAGE plpgsql IMMUTABLE SECURITY INVOKER SET search_path='' AS $$
DECLARE keys text[]; k text; v text;
BEGIN
  IF p_detail IS NULL OR jsonb_typeof(p_detail)<>'object' OR octet_length(p_detail::text)>4000 THEN RETURN false; END IF;
  keys:=CASE p_kind WHEN 'library' THEN ARRAY['resourceType'] WHEN 'schedule' THEN ARRAY['category'] WHEN 'goal' THEN ARRAY['unit'] WHEN 'challenge' THEN ARRAY['unit'] WHEN 'career' THEN ARRAY['mainBranch','subBranch','country','source'] WHEN 'budget' THEN ARRAY['category','currency','amount'] WHEN 'language' THEN ARRAY['language','unit'] WHEN 'workspace' THEN ARRAY['documentType'] ELSE ARRAY[]::text[] END;
  FOR k IN SELECT jsonb_object_keys(p_detail) LOOP
    IF NOT k=ANY(keys) OR jsonb_typeof(p_detail->k)<>'string' THEN RETURN false; END IF;
    v:=p_detail->>k; IF length(btrim(v))=0 OR length(v)>500 OR v~'[[:cntrl:]]' THEN RETURN false; END IF;
  END LOOP;
  IF p_kind='library' THEN RETURN COALESCE(p_detail->>'resourceType' IN ('summary','flashcards','worksheet','notes'),false);
  ELSIF p_kind='schedule' THEN RETURN COALESCE(p_detail->>'category' IN ('exam','assignment','study','event'),false);
  ELSIF p_kind IN ('goal','challenge','language') THEN
    IF NOT COALESCE(p_detail->>'unit' IN ('sessions','minutes','tasks','lessons'),false) THEN RETURN false; END IF;
    RETURN p_kind<>'language' OR COALESCE(length(p_detail->>'language') BETWEEN 2 AND 60,false);
  ELSIF p_kind='career' THEN RETURN COALESCE(length(p_detail->>'mainBranch') BETWEEN 1 AND 100 AND length(p_detail->>'subBranch') BETWEEN 1 AND 100 AND length(p_detail->>'country') BETWEEN 1 AND 80,false);
  ELSIF p_kind='budget' THEN RETURN COALESCE(p_detail->>'category' IN ('tuition','books','travel','equipment','fees','other') AND p_detail->>'currency'~'^[A-Z]{3}$' AND p_detail->>'amount'~'^[0-9]{1,10}(\.[0-9]{1,2})?$',false);
  ELSIF p_kind='workspace' THEN RETURN COALESCE(p_detail->>'documentType' IN ('document','presentation','project','research'),false);
  END IF;
  RETURN false;
END $$;

CREATE FUNCTION scholaverum_family.create_learning_entry(p_actor uuid,p_group uuid,p_kind text,p_title text,p_body text,p_detail jsonb,p_due_at timestamptz,p_target integer,p_collaborative boolean,p_confirm boolean) RETURNS uuid
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE g scholaverum_family.groups%ROWTYPE; v_plan text; v_id uuid;
BEGIN
  SELECT * INTO g FROM scholaverum_family.groups WHERE id=p_group FOR UPDATE;
  IF NOT FOUND OR p_confirm IS DISTINCT FROM true OR NOT EXISTS(SELECT 1 FROM scholaverum_family.memberships WHERE group_id=p_group AND user_id=p_actor) THEN RAISE EXCEPTION 'FAMILY_SHARE_NOT_ALLOWED'; END IF;
  v_plan:=scholaverum_family.active_plan(g.owner_id);
  IF NOT scholaverum_family.learning_kind_allowed(p_kind,v_plan) OR NOT scholaverum_family.validate_learning_detail(p_kind,p_detail) OR p_title IS NULL OR length(btrim(p_title)) NOT BETWEEN 1 AND 120 OR length(p_title)>120 OR p_body IS NULL OR length(p_body)>(CASE WHEN v_plan='family_plus' THEN 5000 ELSE 2000 END) OR p_collaborative IS NULL OR (p_collaborative AND p_kind<>'workspace') THEN RAISE EXCEPTION 'FAMILY_LEARNING_INVALID'; END IF;
  IF (p_kind='schedule' AND p_due_at IS NULL) OR (p_kind<>'schedule' AND p_due_at IS NOT NULL) OR (p_kind IN ('goal','challenge','language') AND (p_target IS NULL OR p_target NOT BETWEEN 1 AND 1000)) OR (p_kind NOT IN ('goal','challenge','language') AND p_target IS NOT NULL) THEN RAISE EXCEPTION 'FAMILY_LEARNING_INVALID'; END IF;
  IF (SELECT count(*) FROM scholaverum_family.learning_entries WHERE group_id=p_group)>=(CASE WHEN v_plan='family_plus' THEN 100 ELSE 40 END) THEN RAISE EXCEPTION 'FAMILY_LEARNING_FULL'; END IF;
  INSERT INTO scholaverum_family.learning_entries(group_id,author_id,kind,title,body,detail,due_at,target,collaborative) VALUES(p_group,p_actor,p_kind,btrim(p_title),p_body,p_detail,p_due_at,p_target,p_collaborative) RETURNING id INTO v_id;
  RETURN v_id;
END $$;

-- Optimistic revision protects simultaneous shared document edits; a members-only
-- edit is possible solely when the author explicitly enabled collaboration.
CREATE FUNCTION scholaverum_family.edit_learning_entry(p_actor uuid,p_group uuid,p_entry uuid,p_revision int,p_title text,p_body text) RETURNS int
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE g scholaverum_family.groups%ROWTYPE; e scholaverum_family.learning_entries%ROWTYPE; v_plan text; new_revision int;
BEGIN
  SELECT * INTO g FROM scholaverum_family.groups WHERE id=p_group FOR UPDATE;
  IF NOT FOUND OR NOT EXISTS(SELECT 1 FROM scholaverum_family.memberships WHERE group_id=p_group AND user_id=p_actor) THEN RAISE EXCEPTION 'FAMILY_ACCESS_REQUIRED'; END IF;
  v_plan:=scholaverum_family.active_plan(g.owner_id);
  SELECT * INTO e FROM scholaverum_family.learning_entries WHERE id=p_entry AND group_id=p_group;
  IF NOT FOUND OR NOT scholaverum_family.learning_kind_allowed(e.kind,v_plan) OR (e.author_id<>p_actor AND NOT e.collaborative) THEN RAISE EXCEPTION 'FAMILY_LEARNING_EDIT_DENIED'; END IF;
  IF p_revision IS NULL OR p_revision<>e.revision THEN RAISE EXCEPTION 'FAMILY_LEARNING_CONFLICT'; END IF;
  IF p_title IS NULL OR length(btrim(p_title)) NOT BETWEEN 1 AND 120 OR length(p_title)>120 OR p_body IS NULL OR length(p_body)>(CASE WHEN v_plan='family_plus' THEN 5000 ELSE 2000 END) THEN RAISE EXCEPTION 'FAMILY_LEARNING_INVALID'; END IF;
  UPDATE scholaverum_family.learning_entries SET title=btrim(p_title),body=p_body,revision=revision+1,updated_at=clock_timestamp() WHERE id=p_entry RETURNING revision INTO new_revision;
  RETURN new_revision;
END $$;
CREATE FUNCTION scholaverum_family.delete_learning_entry(p_actor uuid,p_group uuid,p_entry uuid) RETURNS boolean
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE g scholaverum_family.groups%ROWTYPE;
BEGIN
  SELECT * INTO g FROM scholaverum_family.groups WHERE id=p_group FOR UPDATE;
  IF NOT FOUND OR NOT EXISTS(SELECT 1 FROM scholaverum_family.memberships WHERE group_id=p_group AND user_id=p_actor) THEN RAISE EXCEPTION 'FAMILY_ACCESS_REQUIRED'; END IF;
  DELETE FROM scholaverum_family.learning_entries WHERE id=p_entry AND group_id=p_group AND (author_id=p_actor OR g.owner_id=p_actor);
  RETURN FOUND;
END $$;
-- Explicit self-reported contributions, not automatic monitoring of learning data.
-- The absolute update is idempotent; can be reduced or withdrawn by that member.
CREATE FUNCTION scholaverum_family.set_learning_progress(p_actor uuid,p_group uuid,p_entry uuid,p_amount int,p_confirm boolean) RETURNS int
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE g scholaverum_family.groups%ROWTYPE; e scholaverum_family.learning_entries%ROWTYPE; v_plan text;
BEGIN
  SELECT * INTO g FROM scholaverum_family.groups WHERE id=p_group FOR UPDATE;
  IF NOT FOUND OR NOT EXISTS(SELECT 1 FROM scholaverum_family.memberships WHERE group_id=p_group AND user_id=p_actor) THEN RAISE EXCEPTION 'FAMILY_ACCESS_REQUIRED'; END IF;
  SELECT * INTO e FROM scholaverum_family.learning_entries WHERE id=p_entry AND group_id=p_group;
  IF NOT FOUND OR e.target IS NULL OR p_amount IS NULL OR p_amount NOT BETWEEN 0 AND e.target THEN RAISE EXCEPTION 'FAMILY_LEARNING_INVALID'; END IF;
  IF p_amount=0 THEN DELETE FROM scholaverum_family.learning_progress WHERE entry_id=p_entry AND user_id=p_actor; RETURN 0; END IF;
  v_plan:=scholaverum_family.active_plan(g.owner_id);
  IF p_confirm IS DISTINCT FROM true OR NOT scholaverum_family.learning_kind_allowed(e.kind,v_plan) THEN RAISE EXCEPTION 'FAMILY_SHARE_NOT_ALLOWED'; END IF;
  INSERT INTO scholaverum_family.learning_progress(group_id,entry_id,user_id,amount) VALUES(p_group,p_entry,p_actor,p_amount) ON CONFLICT(entry_id,user_id) DO UPDATE SET amount=EXCLUDED.amount,updated_at=clock_timestamp();
  RETURN p_amount;
END $$;
CREATE FUNCTION scholaverum_family.set_learning_reminder(p_actor uuid,p_group uuid,p_entry uuid,p_remind_at timestamptz,p_enabled boolean) RETURNS boolean
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE g scholaverum_family.groups%ROWTYPE; e scholaverum_family.learning_entries%ROWTYPE;
BEGIN
  SELECT * INTO g FROM scholaverum_family.groups WHERE id=p_group FOR UPDATE;
  IF NOT FOUND OR p_enabled IS NULL OR NOT EXISTS(SELECT 1 FROM scholaverum_family.memberships WHERE group_id=p_group AND user_id=p_actor) THEN RAISE EXCEPTION 'FAMILY_ACCESS_REQUIRED'; END IF;
  IF NOT p_enabled THEN DELETE FROM scholaverum_family.learning_reminders WHERE group_id=p_group AND entry_id=p_entry AND user_id=p_actor; RETURN false; END IF;
  PERFORM scholaverum_family.active_plan(g.owner_id);
  SELECT * INTO e FROM scholaverum_family.learning_entries WHERE id=p_entry AND group_id=p_group AND kind='schedule';
  IF NOT FOUND OR p_remind_at IS NULL OR p_remind_at<=clock_timestamp() OR p_remind_at>e.due_at OR p_remind_at<e.due_at-interval '7 days' THEN RAISE EXCEPTION 'FAMILY_LEARNING_INVALID'; END IF;
  INSERT INTO scholaverum_family.learning_reminders(group_id,entry_id,user_id,remind_at) VALUES(p_group,p_entry,p_actor,p_remind_at) ON CONFLICT(entry_id,user_id) DO UPDATE SET id=gen_random_uuid(),remind_at=EXCLUDED.remind_at,claim_token=NULL,claimed_at=NULL,delivered_at=NULL WHERE scholaverum_family.learning_reminders.remind_at IS DISTINCT FROM EXCLUDED.remind_at;
  RETURN true;
END $$;
-- Current paid group and active-plan filtering, including after downgrade. No raw
-- member progress, private data, card payment info, or others' reminder choices.
CREATE FUNCTION scholaverum_family.read_learning(p_actor uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path='' AS $$
DECLARE m scholaverum_family.memberships%ROWTYPE; g scholaverum_family.groups%ROWTYPE; v_plan text; entries jsonb; totals jsonb; report jsonb;
BEGIN
  SELECT * INTO m FROM scholaverum_family.memberships WHERE user_id=p_actor;
  IF NOT FOUND THEN RETURN NULL; END IF;
  SELECT * INTO g FROM scholaverum_family.groups WHERE id=m.group_id;
  SELECT plan INTO v_plan FROM scholaverum_family.entitlements WHERE owner_id=g.owner_id AND status='active' AND period_start<=statement_timestamp() AND period_end>statement_timestamp();
  IF v_plan IS NULL THEN RETURN NULL; END IF;
  SELECT COALESCE(jsonb_agg(jsonb_build_object('id',e.id,'kind',e.kind,'title',e.title,'body',e.body,'detail',e.detail,'dueAt',e.due_at,'target',e.target,'collaborative',e.collaborative,'revision',e.revision,'createdAt',e.created_at,'updatedAt',e.updated_at,'canEdit',e.author_id=p_actor OR e.collaborative,'canDelete',e.author_id=p_actor OR g.owner_id=p_actor,'groupProgress',CASE WHEN e.target IS NULL THEN NULL ELSE LEAST(e.target,COALESCE((SELECT sum(amount) FROM scholaverum_family.learning_progress WHERE entry_id=e.id),0)) END,'ownProgress',COALESCE((SELECT amount FROM scholaverum_family.learning_progress WHERE entry_id=e.id AND user_id=p_actor),0),'ownReminderAt',(SELECT remind_at FROM scholaverum_family.learning_reminders WHERE entry_id=e.id AND user_id=p_actor)) ORDER BY e.updated_at DESC),'[]'::jsonb) INTO entries FROM scholaverum_family.learning_entries e WHERE e.group_id=g.id AND scholaverum_family.learning_kind_allowed(e.kind,v_plan);
  SELECT COALESCE(jsonb_agg(jsonb_build_object('currency',currency,'amount',amount::text) ORDER BY currency),'[]'::jsonb) INTO totals FROM (SELECT detail->>'currency' AS currency,sum((detail->>'amount')::numeric) AS amount FROM scholaverum_family.learning_entries WHERE group_id=g.id AND kind='budget' AND v_plan='family_plus' GROUP BY detail->>'currency') q;
  SELECT jsonb_build_object('sharedItems7Days',count(*) FILTER(WHERE e.created_at>statement_timestamp()-interval '7 days'),'sharedItems30Days',count(*) FILTER(WHERE e.created_at>statement_timestamp()-interval '30 days'),'completedGoals',count(*) FILTER(WHERE e.target IS NOT NULL AND COALESCE((SELECT sum(amount) FROM scholaverum_family.learning_progress WHERE entry_id=e.id),0)>=e.target),'activeGoals',count(*) FILTER(WHERE e.target IS NOT NULL)) INTO report FROM scholaverum_family.learning_entries e WHERE e.group_id=g.id AND scholaverum_family.learning_kind_allowed(e.kind,v_plan);
  RETURN jsonb_build_object('entries',entries,'budgetTotals',totals,'sharedReport',report);
END $$;
-- Server-only notification queue for the existing opt-in dispatcher (not wired).
-- Generic message identifiers only: no shared document text on a lock screen.
CREATE FUNCTION scholaverum_family.claim_learning_reminders(p_worker uuid,p_limit int) RETURNS jsonb
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE result jsonb;
BEGIN
  IF p_worker IS NULL OR p_limit IS NULL OR p_limit NOT BETWEEN 1 AND 50 THEN RAISE EXCEPTION 'FAMILY_LEARNING_INVALID'; END IF;
  WITH due AS (
    SELECT r.id FROM scholaverum_family.learning_reminders r JOIN scholaverum_family.learning_entries e ON e.id=r.entry_id AND e.group_id=r.group_id JOIN scholaverum_family.groups g ON g.id=r.group_id JOIN scholaverum_family.entitlements b ON b.owner_id=g.owner_id
    WHERE r.delivered_at IS NULL AND r.remind_at<=clock_timestamp() AND e.due_at>=clock_timestamp() AND (r.claimed_at IS NULL OR r.claimed_at<clock_timestamp()-interval '5 minutes') AND b.status='active' AND b.period_start<=clock_timestamp() AND b.period_end>clock_timestamp()
    ORDER BY r.remind_at LIMIT p_limit FOR UPDATE OF r SKIP LOCKED
  ), claimed AS (UPDATE scholaverum_family.learning_reminders r SET claim_token=p_worker,claimed_at=clock_timestamp() FROM due WHERE r.id=due.id RETURNING r.id,r.user_id)
  SELECT COALESCE(jsonb_agg(jsonb_build_object('id',id,'userId',user_id,'kind','family_study_reminder')),'[]'::jsonb) INTO result FROM claimed;
  RETURN result;
END $$;
CREATE FUNCTION scholaverum_family.learning_reminder_current(p_id uuid,p_worker uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $$
  SELECT EXISTS(SELECT 1 FROM scholaverum_family.learning_reminders r JOIN scholaverum_family.learning_entries e ON e.id=r.entry_id AND e.group_id=r.group_id JOIN scholaverum_family.groups g ON g.id=r.group_id JOIN scholaverum_family.entitlements b ON b.owner_id=g.owner_id WHERE r.id=p_id AND r.claim_token=p_worker AND r.delivered_at IS NULL AND r.claimed_at>=statement_timestamp()-interval '5 minutes' AND r.remind_at<=statement_timestamp() AND e.due_at>=statement_timestamp() AND b.status='active' AND b.period_start<=statement_timestamp() AND b.period_end>statement_timestamp())
$$;
CREATE FUNCTION scholaverum_family.ack_learning_reminder(p_id uuid,p_worker uuid) RETURNS boolean
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
BEGIN
  -- Dispatcher must recheck learning_reminder_current immediately before sending,
  -- honor user device preferences, and dedupe using id across delivery retries.
  UPDATE scholaverum_family.learning_reminders SET delivered_at=clock_timestamp() WHERE id=p_id AND claim_token=p_worker AND delivered_at IS NULL AND claimed_at>=clock_timestamp()-interval '5 minutes';
  RETURN FOUND;
END $$;
REVOKE ALL ON FUNCTION scholaverum_family.claim_learning_reminders(uuid,int),scholaverum_family.learning_reminder_current(uuid,uuid),scholaverum_family.ack_learning_reminder(uuid,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION scholaverum_family.claim_learning_reminders(uuid,int),scholaverum_family.learning_reminder_current(uuid,uuid),scholaverum_family.ack_learning_reminder(uuid,uuid) TO service_role;
REVOKE ALL ON FUNCTION scholaverum_family.learning_kind_allowed(text,text),scholaverum_family.validate_learning_detail(text,jsonb),scholaverum_family.create_learning_entry(uuid,uuid,text,text,text,jsonb,timestamptz,int,boolean,boolean),scholaverum_family.edit_learning_entry(uuid,uuid,uuid,int,text,text),scholaverum_family.delete_learning_entry(uuid,uuid,uuid),scholaverum_family.set_learning_progress(uuid,uuid,uuid,int,boolean),scholaverum_family.set_learning_reminder(uuid,uuid,uuid,timestamptz,boolean),scholaverum_family.read_learning(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION scholaverum_family.learning_kind_allowed(text,text),scholaverum_family.validate_learning_detail(text,jsonb),scholaverum_family.create_learning_entry(uuid,uuid,text,text,text,jsonb,timestamptz,int,boolean,boolean),scholaverum_family.edit_learning_entry(uuid,uuid,uuid,int,text,text),scholaverum_family.delete_learning_entry(uuid,uuid,uuid),scholaverum_family.set_learning_progress(uuid,uuid,uuid,int,boolean),scholaverum_family.set_learning_reminder(uuid,uuid,uuid,timestamptz,boolean),scholaverum_family.read_learning(uuid) TO service_role;
COMMIT;
