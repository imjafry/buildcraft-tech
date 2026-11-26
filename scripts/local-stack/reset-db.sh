#!/usr/bin/env bash
# Recreates the local verification database: Supabase stub + every migration in order.
set -euo pipefail
DB=${PGDATABASE:-buildcraft}
export PGHOST=${PGHOST:-127.0.0.1} PGUSER=${PGUSER:-postgres}
cd "$(dirname "$0")/../.."
dropdb --if-exists --force "$DB"
createdb "$DB"
psql -q -v ON_ERROR_STOP=1 -d "$DB" -f scripts/local-stack/supabase-stub.sql
for f in supabase/migrations/*.sql; do
  echo "→ $f"
  psql -q -v ON_ERROR_STOP=1 -d "$DB" -f "$f"
done
echo "Database $DB ready."
