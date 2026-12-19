#!/usr/bin/env bash
set -euo pipefail
# Fresh, network-disabled PostgreSQL, no host ports. Test the same admin image
# using a non-superuser database owner, real direct login, rollback and rerun denial.
cd "$(dirname "$0")/.."
[[ -z "${DOCKER_HOST:-}" && -z "${DOCKER_CONTEXT:-}" ]] || { echo 'Local Docker required.' >&2; exit 1; }
context="$(docker context show)"
case "$(docker context inspect "$context" --format '{{.Endpoints.docker.Host}}')" in unix://*|npipe://*) ;; *) exit 1;; esac
export POSTGRES_PASSWORD="$(node -e "process.stdout.write(require('node:crypto').randomBytes(32).toString('hex'))")"
export FAMILY_CI_ADMIN_PASSWORD="$(node -e "process.stdout.write(require('node:crypto').randomBytes(32).toString('hex'))")"
export FAMILY_CI_RUNTIME_PASSWORD="$(node -e "process.stdout.write(require('node:crypto').randomBytes(32).toString('hex'))")"
export FAMILY_CI_MARKER="$(node -e "process.stdout.write(require('node:crypto').randomBytes(24).toString('hex'))")"
export FAMILY_CI_DB_GUARD="$(node --input-type=module -e "import {FAMILY_STAGE_DB_GUARD_SQL as q} from './scholark-family-stage-host.mjs';process.stdout.write(q)")"
container=''
cleanup(){ if [[ -n "$container" ]]; then docker rm -f -v "$container" >/dev/null || true; fi; unset POSTGRES_PASSWORD FAMILY_CI_ADMIN_PASSWORD FAMILY_CI_RUNTIME_PASSWORD FAMILY_CI_MARKER FAMILY_CI_DB_GUARD; }
trap cleanup EXIT
container="$(docker run --rm -d --network none -e POSTGRES_PASSWORD -e POSTGRES_DB=family_stage postgres:17)"
unset POSTGRES_PASSWORD
psql_admin(){ docker exec -i "$container" psql -X -q -v ON_ERROR_STOP=1 -h /var/run/postgresql -U postgres -d family_stage "$@"; }
ready=false
for i in {1..60}; do
 if docker exec "$container" pg_isready -q -h /var/run/postgresql -U postgres -d family_stage && docker exec "$container" sh -c 'test "$(cat /proc/1/comm)" = postgres' && psql_admin -At -c 'SELECT current_database()' 2>/dev/null | grep -qx family_stage; then ready=true; break; fi
 sleep 1
done
[[ "$ready" == true ]]
# The password goes through stdin into an isolated synthetic DB, not arguments.
{ printf '\\set adminpw %s\n' "$FAMILY_CI_ADMIN_PASSWORD"; cat <<'SQL'
CREATE ROLE family_stage_admin LOGIN CREATEROLE NOSUPERUSER NOCREATEDB NOREPLICATION NOBYPASSRLS PASSWORD :'adminpw';
ALTER DATABASE family_stage OWNER TO family_stage_admin;
SQL
} | psql_admin
# The image joins only the isolated container's network namespace (loopback).
docker run --rm -i --network "container:$container" --entrypoint node \
 -e FAMILY_CI_ADMIN_PASSWORD -e FAMILY_CI_RUNTIME_PASSWORD -e FAMILY_CI_MARKER -e FAMILY_CI_DB_GUARD \
 scholaverum-family-stage-bootstrap-ci --input-type=module < scripts/scholark-family-stage-bootstrap-db.mjs
