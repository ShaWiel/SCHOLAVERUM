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
