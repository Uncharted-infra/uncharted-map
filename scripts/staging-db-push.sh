#!/usr/bin/env bash
set -euo pipefail

if [[ -z ${STAGING_DB_URL:-} ]]; then
  printf '%s\n' 'Set STAGING_DB_URL to the staging PostgreSQL connection URL.' >&2
  exit 1
fi

cd "$(dirname "${BASH_SOURCE[0]}")/.."
node --import tsx ./scripts/assert-staging-db-url.ts
exec pnpm dlx supabase db push --db-url "$STAGING_DB_URL"
