#!/bin/bash
# Aktualizacja serwera produkcyjnego: scripts/deploy.sh [COMMIT]   (domyślnie najnowszy main)
# Instrukcja: docs/technical/DEPLOYMENT.md
set -euo pipefail
cd "$(dirname "$0")/.."
export COMPOSE_FILE=${COMPOSE_FILE:-docker-compose.prod.yml:docker-compose.backup.yml}

# A function, because the checkout below replaces this file while bash is reading it.
main() {
  local previous target
  previous=$(git rev-parse HEAD)
  git fetch -q origin main
  target=$(git rev-parse --verify "${1:-origin/main}^{commit}")
  git checkout -q --detach "$target"

  # Migrations run before `up`: `up` would first stop the working API.
  if ! { docker compose build && scripts/backup.sh run && docker compose run --rm -T migrate; }; then
    git checkout -q --detach "$previous"
    echo "Nie wdrożono. Nadal działa poprzednia wersja: $previous" >&2
    exit 1
  fi

  if ! docker compose up -d --wait; then
    docker compose logs api --tail 50 >&2
    echo "Nowa wersja nie wstała. Powrót: scripts/deploy.sh $previous" >&2
    exit 1
  fi
  docker image prune -f --filter label=com.docker.compose.project=academy-prod >/dev/null
  echo "Wdrożono: $target (poprzednio: $previous)"
}
main "$@"
exit
