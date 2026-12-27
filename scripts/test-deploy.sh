#!/bin/bash
# Deployment drill on a throwaway stack: failed migration, update, return to the old version.
# Tests committed files only.
set -euo pipefail
cd "$(dirname "$0")/.."

export COMPOSE_PROJECT_NAME=academy-deploy-test
tmp=$(mktemp -d)
export COMPOSE_ENV_FILES=$tmp/env
export COMPOSE_FILE=docker-compose.prod.yml:docker-compose.backup.yml:$tmp/drill.yml
cleanup() {
  docker compose --profile backup down -v --rmi local >/dev/null 2>&1 || true
  cd / && rm -rf "$tmp"
}
trap cleanup EXIT

sed -E 's/^([A-Z_0-9]+)=$/\1=drill-dummy/; s|^RESTIC_REPOSITORY=.*|RESTIC_REPOSITORY=/repo|; s/^DOMAIN=.*/DOMAIN=localhost/' .env.prod.example > "$tmp/env"
cat > "$tmp/drill.yml" <<YML
services:
  backup: { volumes: ["repo:/repo"] }
  web: { ports: !reset [] }
volumes: { repo: }
YML

git clone -q . "$tmp/origin"
git -C "$tmp/origin" checkout -q -B main
git clone -q "$tmp/origin" "$tmp/server"
cd "$tmp/server"

migration() { # name, sql
  mkdir -p "$tmp/origin/apps/api/prisma/migrations/$1"
  echo "$2" > "$tmp/origin/apps/api/prisma/migrations/$1/migration.sql"
  git -C "$tmp/origin" add .
  git -C "$tmp/origin" -c user.name=drill -c user.email=drill@example.com commit -qm "$1"
}
sql() { docker compose exec -T postgres sh -c 'psql -U "$POSTGRES_USER" "$POSTGRES_DB" -Atc "'"$1"'"'; }
healthy() { docker compose exec -T api wget -qO- http://127.0.0.1:3000/api/v1/health >/dev/null; }
expect() { [ "$2" = "$3" ] || { echo "FAIL $1: expected '$3', got '$2'" >&2; exit 1; }; echo "OK   $1"; }

docker compose up -d --build --wait
scripts/backup.sh init
first=$(git rev-parse HEAD)
api=$(docker compose ps -q api)

migration 99990101000000_drill_bad 'ALTER TABLE missing_table ADD COLUMN x int;'
if scripts/deploy.sh; then echo "FAIL deployed a broken migration" >&2; exit 1; fi
healthy
expect "broken migration: old API untouched" "$(docker compose ps -q api)" "$api"
expect "broken migration: old code checked out" "$(git rev-parse HEAD)" "$first"

docker compose run --rm -T migrate npx prisma migrate resolve --rolled-back 99990101000000_drill_bad
migration 99990101000000_drill_bad 'CREATE TABLE drill (id int);'
scripts/deploy.sh
healthy
expect "update: new code checked out" "$(git rev-parse HEAD)" "$(git -C "$tmp/origin" rev-parse HEAD)"
expect "update: migration applied" "$(sql 'select count(*) from drill')" 0

scripts/deploy.sh "$first"
healthy
expect "return: old code checked out" "$(git rev-parse HEAD)" "$first"
expect "every deployment kept its own copy" "$(scripts/backup.sh list | grep -c ' academy ')" 3
