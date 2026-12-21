\set ON_ERROR_STOP on
DO $$ BEGIN
  IF EXISTS(SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='scholaverum_family' AND c.relkind='r' AND (NOT c.relrowsecurity OR has_table_privilege('authenticated',c.oid,'SELECT') OR has_table_privilege('anon',c.oid,'INSERT'))) THEN RAISE EXCEPTION 'learning table grants unsafe'; END IF;
  IF EXISTS(SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='scholaverum_family' AND (p.prosecdef OR has_function_privilege('authenticated',p.oid,'EXECUTE') OR has_function_privilege('anon',p.oid,'EXECUTE'))) THEN RAISE EXCEPTION 'learning function grants unsafe'; END IF;
END $$;
SET ROLE service_role;
DO $$ DECLARE g uuid; plusg uuid; basicowner uuid:='00000000-0000-4000-8000-000000000020'; member uuid:='00000000-0000-4000-8000-000000000012'; othermember uuid:='00000000-0000-4000-8000-000000000013'; plusowner uuid:='00000000-0000-4000-8000-000000000011'; plusmember uuid:='00000000-0000-4000-8000-000000000019'; lib uuid; goal uuid; sched uuid; doc uuid; career uuid; language uuid; result jsonb; item jsonb; turn uuid; worker uuid:='40000000-0000-4000-8000-000000000001'; reminder uuid; turn_client uuid:='50000000-0000-4000-8000-000000000001';
BEGIN
  SELECT id INTO g FROM scholaverum_family.groups WHERE owner_id=basicowner;
  SELECT id INTO plusg FROM scholaverum_family.groups WHERE owner_id=plusowner;
  UPDATE scholaverum_family.entitlements SET status='active' WHERE owner_id=plusowner; -- synthetic entitlement fixture only
  lib:=scholaverum_family.create_learning_entry(member,g,'library','Shared notes','Only this copy','{"resourceType":"summary"}',NULL,NULL,false,true);
  BEGIN PERFORM scholaverum_family.create_learning_entry(member,g,'library','Private','No consent','{"resourceType":"summary"}',NULL,NULL,false,false); RAISE EXCEPTION 'expected denial'; EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'FAMILY_SHARE_NOT_ALLOWED' THEN RAISE; END IF; END;
  BEGIN PERFORM scholaverum_family.create_learning_entry(member,g,'library','Private','No private references','{"resourceType":"summary","privateFileId":"x"}',NULL,NULL,false,true); RAISE EXCEPTION 'expected denial'; EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'FAMILY_LEARNING_INVALID' THEN RAISE; END IF; END;
  BEGIN PERFORM scholaverum_family.create_learning_entry(plusowner,g,'library','Foreign','Denied','{"resourceType":"summary"}',NULL,NULL,false,true); RAISE EXCEPTION 'expected denial'; EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'FAMILY_SHARE_NOT_ALLOWED' THEN RAISE; END IF; END;
  BEGIN PERFORM scholaverum_family.edit_learning_entry(othermember,g,lib,1,'Changed','No'); RAISE EXCEPTION 'expected denial'; EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'FAMILY_LEARNING_EDIT_DENIED' THEN RAISE; END IF; END;
  goal:=scholaverum_family.create_learning_entry(member,g,'goal','Practice session','Shared goal','{"unit":"sessions"}',NULL,5,false,true);
  PERFORM scholaverum_family.set_learning_progress(member,g,goal,3,true);
  PERFORM scholaverum_family.set_learning_progress(othermember,g,goal,2,true);
  PERFORM scholaverum_family.set_learning_progress(member,g,goal,3,true); -- absolute, no increment on replay
  result:=scholaverum_family.read_learning(member);
  SELECT value INTO item FROM jsonb_array_elements(result->'entries') WHERE value->>'id'=goal::text;
  IF (item->>'groupProgress')::int<>5 OR (item->>'ownProgress')::int<>3 OR (result->'sharedReport'->>'completedGoals')::int<>1 OR item ? 'authorId' THEN RAISE EXCEPTION 'shared goal projection'; END IF;
  PERFORM scholaverum_family.set_learning_progress(othermember,g,goal,0,false);
  IF (scholaverum_family.read_learning(member)->'sharedReport'->>'completedGoals')::int<>0 THEN RAISE EXCEPTION 'withdrawal not reflected'; END IF;
  sched:=scholaverum_family.create_learning_entry(member,g,'schedule','Exam','Date','{"category":"exam"}',clock_timestamp()+interval '1 day',NULL,false,true);
  PERFORM scholaverum_family.set_learning_reminder(member,g,sched,clock_timestamp()+interval '1 hour',true);
  SELECT value INTO item FROM jsonb_array_elements(scholaverum_family.read_learning(othermember)->'entries') WHERE value->>'id'=sched::text;
  IF item->>'ownReminderAt' IS NOT NULL THEN RAISE EXCEPTION 'another member reminder exposed'; END IF;
  UPDATE scholaverum_family.learning_reminders SET remind_at=clock_timestamp()-interval '1 minute' WHERE entry_id=sched AND user_id=member;
  result:=scholaverum_family.claim_learning_reminders(worker,10);reminder:=(result->0->>'id')::uuid;
  IF reminder IS NULL OR jsonb_array_length(result)<>1 OR result->0 ? 'title' OR NOT scholaverum_family.learning_reminder_current(reminder,worker) THEN RAISE EXCEPTION 'reminder claim projection'; END IF;
  IF jsonb_array_length(scholaverum_family.claim_learning_reminders('40000000-0000-4000-8000-000000000002',10))<>0 THEN RAISE EXCEPTION 'double reminder claim'; END IF;
  -- Check write and subsequent read in separate SQL statements, just as the
  -- dispatcher does. A STABLE read shares a statement snapshot and must not
  -- be combined with a volatile mutation in one boolean expression.
  IF NOT scholaverum_family.ack_learning_reminder(reminder,worker) THEN RAISE EXCEPTION 'reminder acknowledgement failed'; END IF;
  IF scholaverum_family.learning_reminder_current(reminder,worker) THEN RAISE EXCEPTION 'acknowledged reminder still current'; END IF;
  IF scholaverum_family.ack_learning_reminder(reminder,worker) THEN RAISE EXCEPTION 'duplicate acknowledgement accepted'; END IF;
  PERFORM scholaverum_family.set_learning_reminder(member,g,sched,NULL,false);
  IF EXISTS(SELECT 1 FROM scholaverum_family.learning_reminders WHERE id=reminder) THEN RAISE EXCEPTION 'reminder withdrawal failed'; END IF;
  career:=scholaverum_family.create_learning_entry(member,g,'career','Aviation careers','Compare cabin crew and pilot. Verify sources.','{"mainBranch":"Aviation","subBranch":"Cabin crew","country":"Suriname","source":"User research notes"}',NULL,NULL,false,true);
  BEGIN PERFORM scholaverum_family.create_learning_entry(member,g,'budget','Costs','No Plus','{"category":"tuition","currency":"USD","amount":"10.00"}',NULL,NULL,false,true); RAISE EXCEPTION 'expected denial'; EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'FAMILY_LEARNING_INVALID' THEN RAISE; END IF; END;
  PERFORM scholaverum_family.create_learning_entry(plusowner,plusg,'budget','Tuition','Estimate','{"category":"tuition","currency":"USD","amount":"100.25"}',NULL,NULL,false,true);
  PERFORM scholaverum_family.create_learning_entry(plusmember,plusg,'budget','Books','Estimate','{"category":"books","currency":"USD","amount":"15.75"}',NULL,NULL,false,true);
  PERFORM scholaverum_family.create_learning_entry(plusmember,plusg,'budget','Travel','Estimate','{"category":"travel","currency":"SRD","amount":"300"}',NULL,NULL,false,true);
  result:=scholaverum_family.read_learning(plusowner);
  SELECT value INTO item FROM jsonb_array_elements(result->'budgetTotals') WHERE value->>'currency'='USD';
  IF (item->>'amount')::numeric<>116 OR jsonb_array_length(result->'budgetTotals')<>2 THEN RAISE EXCEPTION 'budget currencies or exact sum'; END IF;
  language:=scholaverum_family.create_learning_entry(plusowner,plusg,'language','Dutch challenge','Practice','{"language":"Dutch","unit":"lessons"}',NULL,10,false,true);
  doc:=scholaverum_family.create_learning_entry(plusowner,plusg,'workspace','Family presentation','Draft one','{"documentType":"presentation"}',NULL,NULL,true,true);
  IF scholaverum_family.edit_learning_entry(plusmember,plusg,doc,1,'Family presentation','Draft two')<>2 THEN RAISE EXCEPTION 'workspace revision'; END IF;
  BEGIN PERFORM scholaverum_family.edit_learning_entry(plusowner,plusg,doc,1,'Conflict','Stale'); RAISE EXCEPTION 'expected denial'; EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'FAMILY_LEARNING_CONFLICT' THEN RAISE; END IF; END;
  -- Shared AI claim is idempotent and bound to current group, explicit sources and revision.
  result:=scholaverum_family.claim_ai_turn(member,g,turn_client,'assistant','Explain this shared note',ARRAY[lib],ARRAY[1],true);turn:=(result->>'id')::uuid;
  IF (result->>'claimed')::boolean IS DISTINCT FROM true THEN RAISE EXCEPTION 'AI claim missing'; END IF;
  result:=scholaverum_family.claim_ai_turn(member,g,turn_client,'assistant','Explain this shared note',ARRAY[lib],ARRAY[1],true);
  IF (result->>'claimed')::boolean OR (result->>'id')::uuid<>turn THEN RAISE EXCEPTION 'AI duplicate claim'; END IF;
  BEGIN PERFORM scholaverum_family.claim_ai_turn(member,g,gen_random_uuid(),'assistant','Foreign source',ARRAY[doc],ARRAY[2],true); RAISE EXCEPTION 'expected denial'; EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'FAMILY_AI_INVALID' THEN RAISE; END IF; END;
  BEGIN PERFORM scholaverum_family.claim_ai_turn(member,g,gen_random_uuid(),'assistant','Stale source',ARRAY[lib],ARRAY[99],true); RAISE EXCEPTION 'expected denial'; EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'FAMILY_AI_INVALID' THEN RAISE; END IF; END;
  PERFORM scholaverum_family.finish_ai_turn(member,g,turn,'Synthetic response from test',true);
  IF jsonb_array_length(scholaverum_family.read_ai_turns(othermember))<>1 OR scholaverum_family.read_ai_turns(plusowner)<>'[]'::jsonb THEN RAISE EXCEPTION 'AI cross-group projection'; END IF;
  PERFORM scholaverum_family.edit_learning_entry(member,g,lib,1,'Withdraw old shared note','New text');
  IF jsonb_array_length(scholaverum_family.read_ai_turns(member))<>0 THEN RAISE EXCEPTION 'derived answer retained after source change'; END IF;
  BEGIN PERFORM scholaverum_family.claim_ai_turn(member,g,gen_random_uuid(),'coach','Coach not available',ARRAY[]::uuid[],ARRAY[]::int[],true); RAISE EXCEPTION 'expected denial'; EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'FAMILY_AI_INVALID' THEN RAISE; END IF; END;
  result:=scholaverum_family.claim_ai_turn(plusmember,plusg,gen_random_uuid(),'coach','Coach our shared project',ARRAY[doc],ARRAY[2],true);turn:=(result->>'id')::uuid;
  PERFORM scholaverum_family.finish_ai_turn(plusmember,plusg,turn,'Synthetic shared coaching',true);
  UPDATE scholaverum_family.entitlements SET plan='family' WHERE owner_id=plusowner;
  result:=scholaverum_family.read_learning(plusowner);
  IF EXISTS(SELECT 1 FROM jsonb_array_elements(result->'entries') WHERE value->>'kind' IN ('budget','workspace','language')) OR jsonb_array_length(result->'budgetTotals')<>0 OR jsonb_array_length(scholaverum_family.read_ai_turns(plusowner))<>0 THEN RAISE EXCEPTION 'downgrade exposes Plus items'; END IF;
  UPDATE scholaverum_family.entitlements SET plan='family_plus' WHERE owner_id=plusowner;
  PERFORM scholaverum_family.delete_learning_entry(plusowner,plusg,doc);
  IF jsonb_array_length(scholaverum_family.read_ai_turns(plusowner))<>0 THEN RAISE EXCEPTION 'derived answer retained after source deletion'; END IF;
  PERFORM scholaverum_family.create_learning_entry(plusowner,plusg,'workspace','Race workspace','Draft start','{"documentType":"project"}',NULL,NULL,true,true);
  IF scholaverum_family.read_learning('00000000-0000-4000-8000-000000000030') IS NOT NULL THEN RAISE EXCEPTION 'outsider learning read'; END IF;
END $$;
RESET ROLE;
