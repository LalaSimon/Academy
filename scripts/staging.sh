#!/bin/bash
# Staging na tym komputerze: scripts/staging.sh up | down | reset
set -euo pipefail
cd "$(dirname "$0")/.."

ENV=.env.staging
dc() { docker compose -f docker-compose.prod.yml -f docker-compose.staging.yml --env-file "$ENV" "$@"; }
get() { grep -E "^$1=" "$2" | tail -1 | cut -d= -f2- | sed -E 's/^"(.*)"$/\1/'; }

create_env() {
  local key value
  case "$(get STRIPE_SECRET_KEY .env)" in
    sk_test_*) ;;
    *) echo "STRIPE_SECRET_KEY w .env nie jest testowy — przerywam." >&2; exit 1 ;;
  esac
  umask 077
  while IFS= read -r line; do
    key=${line%%=*}
    case "$line" in
      DOMAIN=) line="DOMAIN=pending.invalid" ;;
      RESEND_API_KEY= | MAIL_FROM= | ADMIN_EMAIL= | STRIPE_SECRET_KEY= | STRIPE_WEBHOOK_SECRET=)
        value=$(get "$key" .env)
        line="$key=$value" ;;
      [A-Z]*=) line="$key=$(openssl rand -hex 32)" ;;
    esac
    echo "$line"
  done < .env.prod.example > "$ENV.tmp"
  {
    echo "MAIL_DEV_REDIRECT_TO=$(get MAIL_DEV_REDIRECT_TO .env)"
    echo "STAGING_PASSWORD=$(openssl rand -hex 8)"
  } >> "$ENV.tmp"
  mv "$ENV.tmp" "$ENV"
}

case "${1:-}" in
  up)
    [ -f "$ENV" ] || create_env
    dc up -d tunnel
    host=
    for _ in $(seq 30); do
      host=$(dc logs --no-log-prefix tunnel 2>/dev/null | grep -oE '[a-z0-9-]+\.trycloudflare\.com' | grep -v '^api\.' | tail -1 || true)
      [ -n "$host" ] && break
      sleep 1
    done
    [ -n "$host" ] || { echo "Tunel nie podał adresu: docker logs academy-staging-tunnel-1" >&2; exit 1; }

    # Adres trafia do linków w mailach, dlatego tunel musi wstać przed API.
    DOMAIN=$host dc up -d --build --wait
    STAGING_PASSWORD=$(get STAGING_PASSWORD "$ENV") \
      dc exec -T -e STAGING_PASSWORD api node < docker/staging/seed-demo.js
    echo
    echo "Adres:  https://$host"
    echo "Login:  admin@example.com (także: nauczyciel@, uczen@, rodzic@example.com)"
    echo "Hasło:  $(get STAGING_PASSWORD "$ENV")"
    ;;
  down) dc down ;;
  # Kasuje dane stagingu; następne `up` założy szkołę od nowa.
  reset) dc down -v ;;
  *) echo "Użycie: scripts/staging.sh up | down | reset" >&2; exit 1 ;;
esac
