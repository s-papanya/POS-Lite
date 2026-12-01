#!/usr/bin/env bash
# Isolated POS-Lite stack for verification. Never touches the dev DB (5432), apps/backend/.env,
# or any deployed database: it runs its own PostgreSQL cluster in $VERIFY_HOME on its own port.
#
#   verify.sh up [--no-build]   build, start throwaway Postgres + app, migrate, seed users and a store
#   verify.sh doctor            read-only: is this instance ours, up, and usable?
#   verify.sh down [--keep-db]  stop what `up` started; delete the throwaway cluster (evidence is kept)
#   verify.sh env               print the connection values (for psql / scripts)
set -euo pipefail

REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../../.." && pwd)"
VERIFY_HOME="${VERIFY_HOME:-/tmp/pos-lite-verify}"
PG_PORT="${VERIFY_PG_PORT:-55432}"
APP_PORT="${VERIFY_APP_PORT:-3901}"
DB_NAME="pos_lite_verify"
PG_BIN="${PG_BIN:-$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | sort -V | tail -1)}"
PGDATA="$VERIFY_HOME/pgdata"
RUN="$VERIFY_HOME/run"
LOGS="$VERIFY_HOME/logs"
DATABASE_URL="postgres://pos_lite@127.0.0.1:$PG_PORT/$DB_NAME"
BASE_URL="http://127.0.0.1:$APP_PORT"
ADMIN_USER=verify_admin MEMBER_USER=verify_member PASSWORD=verify-pass-123
STORE_A="ร้านทดสอบ A" STORE_B="ร้านทดสอบ B"

die() { echo "verify: $*" >&2; exit 1; }
log() { echo "verify: $*"; }

# Safety: the only database this script will ever talk to.
[[ "$DATABASE_URL" == *"127.0.0.1:$PG_PORT/${DB_NAME}" && "$DB_NAME" == *_verify && "$PG_PORT" != 5432 ]] \
  || die "refusing: DATABASE_URL is not the throwaway verify database"

# initdb/postgres refuse to run as root; run them as the postgres user when we are root.
as_pg() { if [[ $(id -u) == 0 ]]; then runuser -u postgres -- "$@"; else "$@"; fi; }

port_busy() { (exec 3<>"/dev/tcp/127.0.0.1/$1") 2>/dev/null; }

# Run the backend with a clean env and cwd so dotenv never loads apps/backend/.env.
backend_env() {
  env -i PATH="$PATH" HOME="$VERIFY_HOME" DATABASE_URL="$DATABASE_URL" PORT="$APP_PORT" \
    FRONTEND_DIST="$REPO/apps/frontend/dist" CORS_ORIGIN="$BASE_URL" TRUST_PROXY=loopback \
    "$@"
}

pg_up() {
  mkdir -p "$RUN" "$LOGS"
  if [[ ! -f "$PGDATA/PG_VERSION" ]]; then
    mkdir -p "$PGDATA"
    [[ $(id -u) == 0 ]] && chown -R postgres "$PGDATA" "$RUN" "$LOGS"
    as_pg "$PG_BIN/initdb" -D "$PGDATA" -U pos_lite --auth=trust -E UTF8 --locale=C.UTF-8 >"$LOGS/initdb.log"
  fi
  if ! as_pg "$PG_BIN/pg_ctl" -D "$PGDATA" status >/dev/null 2>&1; then
    port_busy "$PG_PORT" && die "port $PG_PORT is taken by something else; set VERIFY_PG_PORT"
    as_pg "$PG_BIN/pg_ctl" -D "$PGDATA" -l "$LOGS/postgres.log" -w \
      -o "-p $PG_PORT -k $RUN -c listen_addresses=127.0.0.1" start >/dev/null
  fi
  "$PG_BIN/pg_isready" -h 127.0.0.1 -p "$PG_PORT" -q || die "postgres not ready (see $LOGS/postgres.log)"
  psql -h 127.0.0.1 -p "$PG_PORT" -U pos_lite -d postgres -tAc "SELECT 1 FROM pg_database WHERE datname='$DB_NAME'" | grep -q 1 \
    || psql -h 127.0.0.1 -p "$PG_PORT" -U pos_lite -d postgres -qc "CREATE DATABASE $DB_NAME"
}

app_up() {
  if [[ -f "$RUN/app.pid" ]] && kill -0 "$(cat "$RUN/app.pid")" 2>/dev/null && curl -fsS "$BASE_URL/api/health" >/dev/null 2>&1; then
    log "app already running (pid $(cat "$RUN/app.pid"))"; return
  fi
  rm -f "$RUN/app.pid"
  port_busy "$APP_PORT" && die "port $APP_PORT is taken by something else; set VERIFY_APP_PORT"
  # exec so the recorded pid is node itself (doctor checks it owns the port; down kills exactly it).
  (cd "$VERIFY_HOME" && exec env -i PATH="$PATH" HOME="$VERIFY_HOME" DATABASE_URL="$DATABASE_URL" PORT="$APP_PORT" \
    FRONTEND_DIST="$REPO/apps/frontend/dist" CORS_ORIGIN="$BASE_URL" TRUST_PROXY=loopback \
    node "$REPO/apps/backend/dist/index.js" >"$LOGS/app.log" 2>&1) &
  echo $! >"$RUN/app.pid"
  for _ in $(seq 1 60); do
    curl -fsS "$BASE_URL/api/health" >/dev/null 2>&1 && return
    kill -0 "$(cat "$RUN/app.pid")" 2>/dev/null || die "app exited (see $LOGS/app.log)"
    sleep 0.5
  done
  die "app did not answer /api/health (see $LOGS/app.log)"
}

api_login() { # $1 user -> cookie jar path
  local jar="$RUN/$1.cookies"
  curl -fsS -c "$jar" -H 'content-type: application/json' \
    -d "{\"username\":\"$1\",\"password\":\"$PASSWORD\"}" "$BASE_URL/api/auth/login" >/dev/null
  echo "$jar"
}

seed() {
  for u in "$ADMIN_USER --admin" "$MEMBER_USER"; do
    set -- $u
    (cd "$VERIFY_HOME" && backend_env POS_LITE_PASSWORD="$PASSWORD" \
      node "$REPO/apps/backend/dist/scripts/create-user.js" ${2:-} "$1" "Verify ${1#verify_}") >>"$LOGS/migrate.log"
  done
  local jar; jar=$(api_login "$ADMIN_USER")
  local have; have=$(curl -fsS -b "$jar" "$BASE_URL/api/stores?includeInactive=true")
  for s in "$STORE_A" "$STORE_B"; do
    grep -q "\"$s\"" <<<"$have" || curl -fsS -b "$jar" -H 'content-type: application/json' \
      -d "{\"name\":\"$s\"}" "$BASE_URL/api/stores" >/dev/null
  done
}

cmd_up() {
  if [[ "${1:-}" != "--no-build" ]]; then
    log "building (npm run build)…"
    (cd "$REPO" && npm run build >"$LOGS/build.log" 2>&1) || die "build failed (see $LOGS/build.log)"
  fi
  pg_up
  # Migrate before the app serves traffic; seed users/stores through the running app.
  (cd "$VERIFY_HOME" && backend_env node "$REPO/apps/backend/dist/scripts/migrate.js") >"$LOGS/migrate.log"
  app_up
  seed
  cmd_doctor
  log "READY $BASE_URL  admin=$ADMIN_USER member=$MEMBER_USER password=$PASSWORD"
}

cmd_doctor() {
  local ok=1
  check() { if eval "$2" >/dev/null 2>&1; then echo "  ok   $1"; else echo "  FAIL $1"; ok=0; fi; }
  echo "doctor: $BASE_URL  db=$DATABASE_URL  home=$VERIFY_HOME"
  check "postgres up on $PG_PORT (our cluster)" "as_pg '$PG_BIN/pg_ctl' -D '$PGDATA' status"
  check "database $DB_NAME exists, migrated" "psql '$DATABASE_URL' -tAc 'SELECT count(*) FROM schema_migrations' | grep -qv '^0$'"
  check "app pid alive" "kill -0 \$(cat '$RUN/app.pid')"
  check "port $APP_PORT owned by our pid" "lsof -t -iTCP:$APP_PORT -sTCP:LISTEN | grep -qx \$(cat '$RUN/app.pid')"
  check "/api/health" "curl -fsS '$BASE_URL/api/health'"
  check "frontend served (SPA)" "curl -fsS '$BASE_URL/record' | grep -q '<div id=\"root\"'"
  check "build fresh (dist newer than src)" "[[ -z \$(find '$REPO/apps/backend/src' '$REPO/apps/frontend/src' -newer '$REPO/apps/frontend/dist/index.html' -type f -print -quit) ]]"
  check "admin login works" "jar=\$(api_login $ADMIN_USER) && curl -fsS -b \$jar '$BASE_URL/api/auth/me' | grep -q '\"admin\"'"
  check "seed stores present" "jar=\$(api_login $ADMIN_USER) && curl -fsS -b \$jar '$BASE_URL/api/stores' | grep -q '$STORE_A'"
  [[ $ok == 1 ]] || { echo "doctor: NOT usable"; return 1; }
  echo "doctor: usable"
}

cmd_down() {
  if [[ -f "$RUN/app.pid" ]]; then
    local pid; pid=$(cat "$RUN/app.pid")
    kill "$pid" 2>/dev/null || true
    rm -f "$RUN/app.pid"; log "stopped app (pid $pid)"
  fi
  if [[ -f "$PGDATA/PG_VERSION" ]]; then
    as_pg "$PG_BIN/pg_ctl" -D "$PGDATA" -m fast stop >/dev/null 2>&1 && log "stopped postgres" || true
    if [[ "${1:-}" != "--keep-db" ]]; then rm -rf "$PGDATA" "$RUN"; log "deleted throwaway cluster $PGDATA"; fi
  fi
}

cmd_env() { echo "BASE_URL=$BASE_URL"; echo "DATABASE_URL=$DATABASE_URL"; echo "ADMIN_USER=$ADMIN_USER"; echo "MEMBER_USER=$MEMBER_USER"; echo "PASSWORD=$PASSWORD"; echo "VERIFY_HOME=$VERIFY_HOME"; }

mkdir -p "$VERIFY_HOME" "$LOGS"
case "${1:-}" in
  up) shift; cmd_up "$@" ;;
  doctor) cmd_doctor ;;
  down) shift; cmd_down "$@" ;;
  env) cmd_env ;;
  *) sed -n '2,9p' "$0"; exit 2 ;;
esac
