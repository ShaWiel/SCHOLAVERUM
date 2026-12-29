#!/usr/bin/env bash
set -euo pipefail
# The CI service container ID is injected by the dedicated test job. This script has
# no production host, connection string, or credential fallback.
: "${FAMILY_TEST_CONTAINER:?Disposable CI PostgreSQL container required}"
psql_test() { docker exec -i "$FAMILY_TEST_CONTAINER" psql -X -v ON_ERROR_STOP=1 -U postgres -d family_test "$@"; }
psql_test < supabase/family-draft/bootstrap-test.sql
psql_test < supabase/family-draft/schema.sql
psql_test < supabase/family-draft/transaction-test.sql
race() {
  local left="$1" right="$2" a=0 b=0
  psql_test -c "$left" >/tmp/family-race-left.log 2>&1 & local pid1=$!
  psql_test -c "$right" >/tmp/family-race-right.log 2>&1 & local pid2=$!
  wait "$pid1" || a=$?; wait "$pid2" || b=$?
  cat /tmp/family-race-left.log /tmp/family-race-right.log
  if ! { [[ "$a" -eq 0 && "$b" -ne 0 ]] || [[ "$b" -eq 0 && "$a" -ne 0 ]]; }; then
    echo 'Exactly one concurrent admission must succeed' >&2; exit 1
  fi
}
race "SET ROLE service_role; SELECT scholaverum_family.accept_invite('00000000-0000-4000-8000-000000000015','race15@example.test',repeat('1',64),true);" "SET ROLE service_role; SELECT scholaverum_family.accept_invite('00000000-0000-4000-8000-000000000016','race16@example.test',repeat('2',64),true);"
grep -q 'FAMILY_FULL' /tmp/family-race-left.log /tmp/family-race-right.log
race "SET ROLE service_role; SELECT scholaverum_family.accept_invite('00000000-0000-4000-8000-000000000017','race17@example.test',repeat('3',64),true);" "SET ROLE service_role; SELECT scholaverum_family.accept_invite('00000000-0000-4000-8000-000000000017','race17@example.test',repeat('4',64),true);"
grep -Eq 'FAMILY_ALREADY_MEMBER|duplicate key value violates unique constraint' /tmp/family-race-left.log /tmp/family-race-right.log
psql_test <<'SQL'
DO $$ BEGIN
  IF (SELECT count(*) FROM scholaverum_family.memberships m JOIN scholaverum_family.groups g ON g.id=m.group_id WHERE g.owner_id='00000000-0000-4000-8000-000000000020')<>5 THEN RAISE EXCEPTION 'last seat race failed'; END IF;
  IF (SELECT count(*) FROM scholaverum_family.invites WHERE digest IN (repeat('1',64),repeat('2',64)) AND consumed_at IS NOT NULL)<>1 THEN RAISE EXCEPTION 'both last-seat invitation tokens consumed'; END IF;
  IF (SELECT count(*) FROM scholaverum_family.memberships WHERE user_id='00000000-0000-4000-8000-000000000017')<>1 THEN RAISE EXCEPTION 'global membership race failed'; END IF;
  IF (SELECT count(*) FROM scholaverum_family.invites WHERE digest IN (repeat('3',64),repeat('4',64)) AND consumed_at IS NOT NULL)<>1 THEN RAISE EXCEPTION 'both cross-group invitation tokens consumed'; END IF;
END $$;
SQL
echo 'Family database transaction, role boundary and concurrency tests passed.'

psql_test < supabase/family-draft/credits.sql
psql_test < supabase/family-draft/credit-test.sql
# Only one final credit may be consumed under simultaneous requests.
base="SET ROLE service_role; SELECT scholaverum_family.charge_credit('00000000-0000-4000-8000-000000000020',(SELECT id FROM scholaverum_family.groups WHERE owner_id='00000000-0000-4000-8000-000000000020'),"
race "${base}'10000000-0000-4000-8000-000000000009','individual',1);" "${base}'10000000-0000-4000-8000-000000000010','individual',1);"
grep -q 'FAMILY_INDIVIDUAL_LIMIT' /tmp/family-race-left.log /tmp/family-race-right.log
# A simultaneous retry of one identical request is successful twice but charged once.
replay="SET ROLE service_role; SELECT scholaverum_family.charge_credit('00000000-0000-4000-8000-000000000021',(SELECT id FROM scholaverum_family.groups WHERE owner_id='00000000-0000-4000-8000-000000000021'),'10000000-0000-4000-8000-000000000011','individual',3);"
psql_test -c "$replay" >/tmp/family-credit-replay-a.log 2>&1 & pid1=$!
psql_test -c "$replay" >/tmp/family-credit-replay-b.log 2>&1 & pid2=$!
wait "$pid1"; wait "$pid2"
psql_test <<'SQL'
DO $$ BEGIN
  IF (SELECT COALESCE(sum(c.amount),0) FROM scholaverum_family.credit_charges c JOIN scholaverum_family.groups g ON g.id=c.group_id WHERE g.owner_id='00000000-0000-4000-8000-000000000020')<>10 THEN RAISE EXCEPTION 'credit race exceeded budget'; END IF;
  IF (SELECT count(*) FROM scholaverum_family.credit_charges WHERE request_id='10000000-0000-4000-8000-000000000011')<>1 THEN RAISE EXCEPTION 'concurrent retry debited twice'; END IF;
END $$;
SQL
echo 'Family credit budgets, seat replacement, idempotency and concurrent debit tests passed.'

psql_test < supabase/family-draft/learning.sql
psql_test < supabase/family-draft/family-ai.sql
psql_test < supabase/family-draft/learning-test.sql
echo 'Family library, calendar, goals, career, budgets, collaborative edits, privacy, reminders and shared AI fixture tests passed.'

workspace_group="(SELECT id FROM scholaverum_family.groups WHERE owner_id='00000000-0000-4000-8000-000000000011')"
workspace_entry="(SELECT id FROM scholaverum_family.learning_entries WHERE title='Race workspace')"
race "SET ROLE service_role; SELECT scholaverum_family.edit_learning_entry('00000000-0000-4000-8000-000000000011',$workspace_group,$workspace_entry,1,'Race workspace','Edit A');" "SET ROLE service_role; SELECT scholaverum_family.edit_learning_entry('00000000-0000-4000-8000-000000000019',$workspace_group,$workspace_entry,1,'Race workspace','Edit B');"
grep -q 'FAMILY_LEARNING_CONFLICT' /tmp/family-race-left.log /tmp/family-race-right.log
ai_replay="SET ROLE service_role; SELECT scholaverum_family.claim_ai_turn('00000000-0000-4000-8000-000000000012',(SELECT id FROM scholaverum_family.groups WHERE owner_id='00000000-0000-4000-8000-000000000020'),'50000000-0000-4000-8000-000000000002','assistant','Concurrent claim',ARRAY[]::uuid[],ARRAY[]::int[],true);"
psql_test -c "$ai_replay" >/tmp/family-ai-a.log 2>&1 & pid1=$!
psql_test -c "$ai_replay" >/tmp/family-ai-b.log 2>&1 & pid2=$!
wait "$pid1"; wait "$pid2"
# Exactly one generation claim is returned even when one request is repeated in parallel.
grep -q '"claimed": true' /tmp/family-ai-a.log /tmp/family-ai-b.log
grep -q '"claimed": false' /tmp/family-ai-a.log /tmp/family-ai-b.log
psql_test <<'SQL'
DO $$ BEGIN
 IF (SELECT revision FROM scholaverum_family.learning_entries WHERE title='Race workspace')<>2 THEN RAISE EXCEPTION 'workspace concurrent revision'; END IF;
 IF (SELECT count(*) FROM scholaverum_family.ai_turns WHERE client_request_id='50000000-0000-4000-8000-000000000002')<>1 THEN RAISE EXCEPTION 'shared AI duplicate request'; END IF;
END $$;
SQL
echo 'Family concurrent workspace edit and AI generation claim tests passed.'

psql_test < supabase/family-draft/billing.sql
psql_test < supabase/family-draft/billing-test.sql
# Two simultaneous creates have exactly one new intent and no duplicate checkout.
billing_intent="SET ROLE service_role; SELECT scholaverum_family.new_checkout_intent('00000000-0000-4000-8000-000000000026','family','pri_aaaaaaaaaaaaaaaaaaaaaaaaaa',3999,true);"
psql_test -c "$billing_intent" >/tmp/family-billing-a.log 2>&1 & pid1=$!
psql_test -c "$billing_intent" >/tmp/family-billing-b.log 2>&1 & pid2=$!
wait "$pid1"; wait "$pid2"
grep -q '"created": true' /tmp/family-billing-a.log /tmp/family-billing-b.log
grep -q '"created": false' /tmp/family-billing-a.log /tmp/family-billing-b.log
echo 'Family sandbox checkout intent race, payment proof, state ordering and adjustment hold tests passed.'
