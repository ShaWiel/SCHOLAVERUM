#!/usr/bin/env bash
set -euo pipefail
# No existing container, remote Docker daemon, DB URL, API key or cloud env is
# accepted. This is a disposable, offline, synthetic test runner, not a deploy.
cd "$(dirname "$0")/.."
command -v docker >/dev/null || { echo 'Docker is required for the isolated PostgreSQL fixture.' >&2; exit 1; }
command -v node >/dev/null || { echo 'Node.js 22+ is required.' >&2; exit 1; }
if [[ -n "${DOCKER_HOST:-}" || -n "${DOCKER_CONTEXT:-}" ]]; then echo 'Explicit remote Docker configuration is not allowed.' >&2; exit 1; fi
context="$(docker context show)"
endpoint="$(docker context inspect "$context" --format '{{.Endpoints.docker.Host}}')"
case "$endpoint" in unix://*|npipe://*) ;; *) echo 'A local Docker daemon is required.' >&2; exit 1;; esac
nonce="$(node -e "process.stdout.write(require('node:crypto').randomBytes(24).toString('hex'))")"
export POSTGRES_PASSWORD="$(node -e "process.stdout.write(require('node:crypto').randomBytes(32).toString('hex'))")"
container=''
cleanup(){ if [[ -n "$container" ]]; then docker rm -f -v "$container" >/dev/null || true; fi; unset POSTGRES_PASSWORD; }
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
container="$(docker run --rm -d --network none --label "scholaverum.family.local-stage=$nonce" -e POSTGRES_PASSWORD -e POSTGRES_DB=family_stage postgres:17)"
unset POSTGRES_PASSWORD
psql_stage(){ docker exec -i "$container" psql -X -q -v ON_ERROR_STOP=1 -h /var/run/postgresql -U postgres -d family_stage "$@"; }
ready=false
for i in {1..60}; do
  if docker exec "$container" pg_isready -q -h /var/run/postgresql -U postgres -d family_stage && psql_stage -At -c 'SELECT current_database()' 2>/dev/null | grep -qx family_stage; then
    # pg_isready can succeed during the image's temporary init daemon. Wait for
    # the final process to become PID 1 before running any bootstrap SQL.
    if docker exec "$container" sh -c 'test "$(cat /proc/1/comm)" = postgres'; then ready=true; break; fi
  fi
  sleep 1
done
[[ "$ready" == true ]] || { echo 'Disposable database failed to start.' >&2; exit 1; }
psql_stage -v "nonce=$nonce" <<'SQL'
DO $$ BEGIN
  IF current_database()<>'family_stage' OR to_regnamespace('auth') IS NOT NULL OR to_regnamespace('scholaverum_family') IS NOT NULL OR to_regnamespace('scholaverum_stage_meta') IS NOT NULL THEN
    RAISE EXCEPTION 'not a fresh family staging fixture';
  END IF;
END $$;
CREATE SCHEMA scholaverum_stage_meta;
REVOKE ALL ON SCHEMA scholaverum_stage_meta FROM PUBLIC;
CREATE TABLE scholaverum_stage_meta.marker(nonce text PRIMARY KEY);
INSERT INTO scholaverum_stage_meta.marker VALUES (:'nonce');
SQL
for file in bootstrap-test.sql schema.sql credits.sql learning.sql family-ai.sql billing.sql; do
  psql_stage < "supabase/family-draft/$file"
done
# Child receives only non-secret synthetic instance identifiers; any production
# environment variables are removed. No network requests or real Paddle calls.
env -i PATH="$PATH" HOME="$HOME" FAMILY_STAGE_CONTAINER="$container" FAMILY_STAGE_NONCE="$nonce" node scripts/scholark-family-local-stage-smoke.mjs
# Stage-only server role: verify real SQL permissions in the same offline fixture.
# No login is granted by the role setup itself; activate here only on this
# disposable container's local Unix socket to validate direct login scope.
psql_stage -v "nonce=$nonce" < supabase/family-draft/stage-runtime-role.sql
psql_stage -c 'ALTER ROLE family_stage_runtime LOGIN'
role_query(){ docker exec -i "$container" psql -X -qAt -v ON_ERROR_STOP=1 -h /var/run/postgresql -U family_stage_runtime -d family_stage "$@"; }
[[ "$(role_query -c 'SELECT current_user||'"'"':'"'"'||session_user')" == 'family_stage_runtime:family_stage_runtime' ]]
[[ "$(role_query -c 'SELECT nonce FROM scholaverum_stage_meta.marker')" == "$nonce" ]]
guard_sql="$(node --input-type=module -e "import {FAMILY_STAGE_DB_GUARD_SQL as q} from './scholark-family-stage-host.mjs';process.stdout.write(q)")"
[[ "$(role_query -c "$guard_sql")" == "family_stage|family_stage_runtime|family_stage_runtime|$nonce|t|t|t" ]]
role_query -c "SELECT scholaverum_family.read_dashboard('00000000-0000-4000-8000-000000000001')" >/dev/null
for forbidden in 'SELECT * FROM auth.users' 'UPDATE scholaverum_stage_meta.marker SET nonce=nonce' 'CREATE TABLE scholaverum_family.unapproved(id int)' 'CREATE TEMP TABLE unapproved(id int)' 'SET ROLE service_role'; do
  if role_query -c "$forbidden" >/dev/null 2>&1; then echo 'Unexpected stage runtime permission' >&2; exit 1; fi
done
echo 'PASS dedicated Family stage runtime role, immutable marker, private synthetic accounts, no DDL or service-role membership.'
