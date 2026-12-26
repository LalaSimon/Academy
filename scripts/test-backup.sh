#!/bin/bash
# Restore drill on a throwaway stack: rollback of a running school, then a lost server.
set -euo pipefail
cd "$(dirname "$0")/.."

export COMPOSE_PROJECT_NAME=academy-backup-test
export COMPOSE_FILE=docker-compose.prod.yml:docker-compose.backup.yml
repo=academy-backup-test-repo
tmp=$(mktemp -d)
export COMPOSE_ENV_FILES=$tmp/env
cleanup() {
  docker compose --profile backup down -v --rmi local >/dev/null 2>&1 || true
  docker volume rm "$repo" >/dev/null 2>&1 || true
  rm -rf "$tmp"
}
trap cleanup EXIT

sed -E 's/^([A-Z_0-9]+)=$/\1=drill-dummy/; s|^RESTIC_REPOSITORY=.*|RESTIC_REPOSITORY=/repo|' .env.prod.example > "$tmp/env"
# Outside the project, so that `down -v` below does not take the copies with it.
cat > "$tmp/repo.yml" <<YML
services: { backup: { volumes: ["repo:/repo"] } }
volumes: { repo: { external: true, name: $repo } }
YML
export COMPOSE_FILE=$COMPOSE_FILE:$tmp/repo.yml
docker volume create "$repo" >/dev/null

start() { docker compose up -d --build --wait api; }
admin() { docker compose exec -T api node dist/cli/create-admin "$1@example.com" Test Admin >/dev/null; }
mc() { docker compose exec -T minio sh -c 'mc alias set drill http://127.0.0.1:9000 "$MINIO_ROOT_USER" "$MINIO_ROOT_PASSWORD" >/dev/null && '"$1"; }
# Through the API container, so it also proves the restricted account can read.
emails() { docker compose exec -T api node -e 'const { PrismaClient } = require("@prisma/client"); const { PrismaPg } = require("@prisma/adapter-pg"); const p = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) }); p.user.findMany({ orderBy: { email: "asc" } }).then((u) => { console.log(u.map((x) => x.email).join()); return p.$disconnect(); })'; }
expect() { [ "$2" = "$3" ] || { echo "FAIL $1: expected '$3', got '$2'" >&2; exit 1; }; echo "OK   $1"; }

start
admin kept
mc 'echo lesson | mc pipe drill/academy-files/lesson.txt' >/dev/null
scripts/backup.sh init
scripts/backup.sh run

admin later
mc 'mc rm drill/academy-files/lesson.txt' >/dev/null
if scripts/backup.sh restore no-such-copy </dev/null; then echo "FAIL restored a missing copy" >&2; exit 1; fi
start
expect "failed restore: data untouched" "$(emails)" kept@example.com,later@example.com

scripts/backup.sh restore </dev/null
start
expect "rollback: accounts" "$(emails)" kept@example.com
expect "rollback: file" "$(mc 'mc cat drill/academy-files/lesson.txt')" lesson
expect "rollback: previous database kept" \
  "$(docker compose exec -T postgres sh -c 'psql -U "$POSTGRES_USER" -d postgres -Atc "select count(*) from pg_database where datname like '"'before_restore_%'"'"')" 1

docker compose --profile backup down -v
scripts/backup.sh restore </dev/null
start
expect "lost server: accounts" "$(emails)" kept@example.com
expect "lost server: file" "$(mc 'mc cat drill/academy-files/lesson.txt')" lesson
admin new
expect "lost server: new account" "$(emails)" kept@example.com,new@example.com
