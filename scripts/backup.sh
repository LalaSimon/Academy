#!/bin/bash
# Kopie zapasowe bazy i plików: scripts/backup.sh init | run | list | restore [ID]
# Instrukcja: docs/technical/BACKUP.md
set -euo pipefail
cd "$(dirname "$0")/.."
export COMPOSE_FILE=${COMPOSE_FILE:-docker-compose.prod.yml:docker-compose.backup.yml}

dc() { docker compose "$@"; }
restic() { dc run --rm -T backup "$@"; }

run() {
  umask 077
  tmp=$(mktemp -d)
  trap 'rm -rf "$tmp"' EXIT
  # Database first: every file it mentions is then already on disk.
  # Uncompressed, because restic compresses and skips the parts it already has.
  dc exec -T postgres sh -c 'pg_dump -Fc -Z0 -U "$POSTGRES_USER" "$POSTGRES_DB"' > "$tmp/academy.dump"
  # Copied into the container before restic starts: with a bind mount that cannot be
  # read, restic still saves a copy, only without the database.
  dc run --rm -T --entrypoint sh backup -ec '
    mkdir /db && cat > /db/academy.dump
    restic backup /db /files --exclude /files/.minio.sys/tmp
  ' < "$tmp/academy.dump"
  restic unlock # only locks left by a crashed run
  # Same-day copies are kept too: the one made before a deployment must survive the next run.
  restic forget --keep-within 3d --keep-daily 7 --keep-weekly 4 --prune
  restic check
  echo "Kopia gotowa: $(date '+%F %T')"
}

restore() {
  local snapshot=$1 old
  old="before_restore_$(date +%Y%m%d_%H%M%S)"
  dc up -d --wait postgres
  dc stop api web minio

  # Into a new database: a failed restore leaves the current one untouched.
  dc exec -T postgres sh -c 'dropdb --if-exists -U "$POSTGRES_USER" restored && createdb -U "$POSTGRES_USER" restored'
  restic dump "$snapshot" /db/academy.dump |
    dc exec -T postgres sh -c 'pg_restore --exit-on-error --no-owner --no-acl -U "$POSTGRES_USER" -d restored'
  restic restore "$snapshot" --target / --include /files

  dc exec -T postgres sh -c 'psql -v ON_ERROR_STOP=1 -v db="$POSTGRES_DB" -v old='"$old"' -U "$POSTGRES_USER" -d postgres' <<'SQL'
SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = :'db';
BEGIN;
ALTER DATABASE :"db" RENAME TO :"old";
ALTER DATABASE restored RENAME TO :"db";
COMMIT;
SQL
  dc run --rm -T db-role
  echo "Odtworzone. Poprzednia baza została jako $old."
  echo "Uruchom aplikację: docker compose -f docker-compose.prod.yml up -d --build --wait"
}

case "${1:-}" in
  init) restic init ;;
  run) run ;;
  list) restic snapshots ;;
  restore)
    if [ -t 0 ]; then
      read -rp "Aplikacja zostanie zatrzymana, a dane zastąpione kopią. Wpisz TAK: " answer
      [ "$answer" = TAK ] || exit 1
    fi
    restore "${2:-latest}"
    ;;
  *) echo "Użycie: scripts/backup.sh init | run | list | restore [ID]" >&2; exit 1 ;;
esac
