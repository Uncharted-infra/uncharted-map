#!/usr/bin/env bash
set -euo pipefail

root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
container="$(docker run --rm --detach --env POSTGRES_HOST_AUTH_METHOD=trust postgres:17)"
trap 'docker stop "$container" >/dev/null' EXIT

for ((attempt = 0; attempt < 100; attempt++)); do
  if docker exec "$container" pg_isready -h localhost -U postgres >/dev/null 2>&1; then
    break
  fi
  sleep 0.2
done

for file in "$root/tests/bootstrap.sql" "$root"/migrations/*.sql "$root/tests/pilot_isolation.sql"; do
  echo "Running ${file#"$root/"}"
  docker exec -i "$container" psql --no-psqlrc --quiet -U postgres -v ON_ERROR_STOP=1 < "$file"
done
