-- Shared AI turns in the disposable fixture. Never reads personal chat or AI memory.
-- Actual generation, credit reservation and refund policy stay in the trusted
-- server integration. A pending claim is never automatically retried/charged twice.
BEGIN;
CREATE TABLE scholaverum_family.ai_turns (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), group_id uuid NOT NULL, actor_id uuid NOT NULL,
  client_request_id uuid NOT NULL, mode text NOT NULL CHECK(mode IN ('assistant','coach')),
  question text NOT NULL CHECK(length(btrim(question)) BETWEEN 1 AND 1500),
  selected_entries uuid[] NOT NULL CHECK(cardinality(selected_entries)<=6),
  status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','complete','failed')),
  answer text CHECK(length(answer) BETWEEN 1 AND 6000),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(), completed_at timestamptz,
  UNIQUE(group_id,actor_id,client_request_id),
  CHECK((status='complete' AND answer IS NOT NULL AND completed_at IS NOT NULL) OR (status='failed' AND answer IS NULL AND completed_at IS NOT NULL) OR (status='pending' AND answer IS NULL AND completed_at IS NULL)),
  FOREIGN KEY(group_id,actor_id) REFERENCES scholaverum_family.memberships(group_id,user_id) ON DELETE CASCADE
);
CREATE INDEX family_ai_turns_group_created ON scholaverum_family.ai_turns(group_id,created_at DESC);
ALTER TABLE scholaverum_family.ai_turns ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE scholaverum_family.ai_turns FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT,UPDATE,DELETE ON TABLE scholaverum_family.ai_turns TO service_role;
CREATE FUNCTION scholaverum_family.claim_ai_turn(p_actor uuid,p_group uuid,p_client uuid,p_mode text,p_question text,p_entries uuid[],p_revisions int[],p_confirm boolean) RETURNS jsonb
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE g scholaverum_family.groups%ROWTYPE; v_plan text; t scholaverum_family.ai_turns%ROWTYPE; v_entry uuid; v_index int:=0;
BEGIN
  SELECT * INTO g FROM scholaverum_family.groups WHERE id=p_group FOR UPDATE;
  IF NOT FOUND OR NOT EXISTS(SELECT 1 FROM scholaverum_family.memberships WHERE group_id=p_group AND user_id=p_actor) THEN RAISE EXCEPTION 'FAMILY_ACCESS_REQUIRED'; END IF;
  v_plan:=scholaverum_family.active_plan(g.owner_id);
  IF p_confirm IS DISTINCT FROM true OR p_client IS NULL OR p_mode IS NULL OR p_mode NOT IN ('assistant','coach') OR (p_mode='coach' AND v_plan<>'family_plus') OR p_question IS NULL OR length(btrim(p_question)) NOT BETWEEN 1 AND 1500 OR length(p_question)>1500 OR p_entries IS NULL OR p_revisions IS NULL OR cardinality(p_entries)<>cardinality(p_revisions) OR cardinality(p_entries)>6 OR cardinality(p_entries)<>(SELECT count(DISTINCT x) FROM unnest(p_entries) x) THEN RAISE EXCEPTION 'FAMILY_AI_INVALID'; END IF;
  FOREACH v_entry IN ARRAY p_entries LOOP
    v_index:=v_index+1;
    IF NOT EXISTS(SELECT 1 FROM scholaverum_family.learning_entries WHERE group_id=p_group AND id=v_entry AND revision=p_revisions[v_index] AND scholaverum_family.learning_kind_allowed(kind,v_plan)) THEN RAISE EXCEPTION 'FAMILY_AI_INVALID'; END IF;
  END LOOP;
  SELECT * INTO t FROM scholaverum_family.ai_turns WHERE group_id=p_group AND actor_id=p_actor AND client_request_id=p_client;
  IF FOUND THEN
    IF t.question<>btrim(p_question) OR t.mode<>p_mode OR t.selected_entries<>p_entries THEN RAISE EXCEPTION 'FAMILY_AI_CONFLICT'; END IF;
    RETURN jsonb_build_object('id',t.id,'status',t.status,'claimed',false,'answer',t.answer);
  END IF;
  IF (SELECT count(*) FROM scholaverum_family.ai_turns WHERE group_id=p_group)>=60 OR (SELECT count(*) FROM scholaverum_family.ai_turns WHERE group_id=p_group AND status='pending')>=2 THEN RAISE EXCEPTION 'FAMILY_AI_LIMIT'; END IF;
  INSERT INTO scholaverum_family.ai_turns(group_id,actor_id,client_request_id,mode,question,selected_entries) VALUES(p_group,p_actor,p_client,p_mode,btrim(p_question),p_entries) RETURNING * INTO t;
  RETURN jsonb_build_object('id',t.id,'status',t.status,'claimed',true);
END $$;
CREATE FUNCTION scholaverum_family.finish_ai_turn(p_actor uuid,p_group uuid,p_turn uuid,p_answer text,p_success boolean) RETURNS boolean
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE g scholaverum_family.groups%ROWTYPE; t scholaverum_family.ai_turns%ROWTYPE; v_plan text;
BEGIN
  SELECT * INTO g FROM scholaverum_family.groups WHERE id=p_group FOR UPDATE;
  IF NOT FOUND OR p_success IS NULL OR NOT EXISTS(SELECT 1 FROM scholaverum_family.memberships WHERE group_id=p_group AND user_id=p_actor) THEN RAISE EXCEPTION 'FAMILY_ACCESS_REQUIRED'; END IF;
  SELECT * INTO t FROM scholaverum_family.ai_turns WHERE id=p_turn AND group_id=p_group AND actor_id=p_actor;
  IF NOT FOUND OR t.status<>'pending' THEN RAISE EXCEPTION 'FAMILY_AI_CONFLICT'; END IF;
  IF p_success THEN
    v_plan:=scholaverum_family.active_plan(g.owner_id);
    IF (t.mode='coach' AND v_plan<>'family_plus') OR p_answer IS NULL OR length(btrim(p_answer)) NOT BETWEEN 1 AND 6000 OR length(p_answer)>6000 OR EXISTS(SELECT 1 FROM unnest(t.selected_entries) selected WHERE NOT EXISTS(SELECT 1 FROM scholaverum_family.learning_entries e WHERE e.id=selected AND e.group_id=p_group AND scholaverum_family.learning_kind_allowed(e.kind,v_plan))) THEN RAISE EXCEPTION 'FAMILY_AI_INVALID'; END IF;
    UPDATE scholaverum_family.ai_turns SET status='complete',answer=p_answer,completed_at=clock_timestamp() WHERE id=p_turn;
  ELSE UPDATE scholaverum_family.ai_turns SET status='failed',completed_at=clock_timestamp() WHERE id=p_turn; END IF;
  RETURN p_success;
END $$;
CREATE FUNCTION scholaverum_family.read_ai_turns(p_actor uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path='' AS $$
DECLARE m scholaverum_family.memberships%ROWTYPE; g scholaverum_family.groups%ROWTYPE; v_plan text; result jsonb;
BEGIN
  SELECT * INTO m FROM scholaverum_family.memberships WHERE user_id=p_actor;
  IF NOT FOUND THEN RETURN NULL; END IF;
  SELECT * INTO g FROM scholaverum_family.groups WHERE id=m.group_id;
  SELECT plan INTO v_plan FROM scholaverum_family.entitlements WHERE owner_id=g.owner_id AND status='active' AND period_start<=statement_timestamp() AND period_end>statement_timestamp();
  IF v_plan IS NULL THEN RETURN NULL; END IF;
  SELECT COALESCE(jsonb_agg(jsonb_build_object('id',id,'mode',mode,'question',question,'answer',answer,'createdAt',created_at,'canDelete',actor_id=p_actor OR g.owner_id=p_actor) ORDER BY created_at),'[]'::jsonb) INTO result FROM scholaverum_family.ai_turns WHERE group_id=g.id AND status='complete' AND (mode='assistant' OR v_plan='family_plus') AND NOT EXISTS(SELECT 1 FROM unnest(selected_entries) selected WHERE NOT EXISTS(SELECT 1 FROM scholaverum_family.learning_entries e WHERE e.id=selected AND e.group_id=g.id AND scholaverum_family.learning_kind_allowed(e.kind,v_plan)));
  RETURN result;
END $$;
CREATE FUNCTION scholaverum_family.delete_ai_turn(p_actor uuid,p_group uuid,p_turn uuid) RETURNS boolean
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE g scholaverum_family.groups%ROWTYPE;
BEGIN
  SELECT * INTO g FROM scholaverum_family.groups WHERE id=p_group FOR UPDATE;
  IF NOT FOUND OR NOT EXISTS(SELECT 1 FROM scholaverum_family.memberships WHERE group_id=p_group AND user_id=p_actor) THEN RAISE EXCEPTION 'FAMILY_ACCESS_REQUIRED'; END IF;
  -- Keep the idempotency record; hide the shared content instead of allowing a
  -- browser retry to generate/charge again. Pending claims are not deleted.
  UPDATE scholaverum_family.ai_turns SET status='failed',question='Removed shared turn',selected_entries=ARRAY[]::uuid[],answer=NULL,completed_at=clock_timestamp() WHERE group_id=p_group AND id=p_turn AND status='complete' AND (actor_id=p_actor OR g.owner_id=p_actor);
  RETURN FOUND;
END $$;
-- Withdrawing or editing an explicitly shared source invalidates derived turns,
-- including in-flight generations. No previously shared answer remains visible.
CREATE FUNCTION scholaverum_family.invalidate_ai_source() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
BEGIN
  UPDATE scholaverum_family.ai_turns SET status='failed',question='Removed shared source',answer=NULL,selected_entries=ARRAY[]::uuid[],completed_at=clock_timestamp() WHERE group_id=OLD.group_id AND OLD.id=ANY(selected_entries) AND status IN ('pending','complete');
  RETURN NULL;
END $$;
CREATE TRIGGER family_ai_source_deleted AFTER DELETE ON scholaverum_family.learning_entries FOR EACH ROW EXECUTE FUNCTION scholaverum_family.invalidate_ai_source();
CREATE TRIGGER family_ai_source_changed AFTER UPDATE OF title,body ON scholaverum_family.learning_entries FOR EACH ROW WHEN (OLD.title IS DISTINCT FROM NEW.title OR OLD.body IS DISTINCT FROM NEW.body) EXECUTE FUNCTION scholaverum_family.invalidate_ai_source();
REVOKE ALL ON FUNCTION scholaverum_family.invalidate_ai_source() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION scholaverum_family.invalidate_ai_source() TO service_role;
REVOKE ALL ON FUNCTION scholaverum_family.claim_ai_turn(uuid,uuid,uuid,text,text,uuid[],int[],boolean),scholaverum_family.finish_ai_turn(uuid,uuid,uuid,text,boolean),scholaverum_family.read_ai_turns(uuid),scholaverum_family.delete_ai_turn(uuid,uuid,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION scholaverum_family.claim_ai_turn(uuid,uuid,uuid,text,text,uuid[],int[],boolean),scholaverum_family.finish_ai_turn(uuid,uuid,uuid,text,boolean),scholaverum_family.read_ai_turns(uuid),scholaverum_family.delete_ai_turn(uuid,uuid,uuid) TO service_role;
COMMIT;
