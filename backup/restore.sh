#!/usr/bin/env bash
# Restores a backup into an empty Supabase database. See docs/deployment.md.
# Usage: DATABASE_URL=... BACKUP_PASSPHRASE=... restore.sh golf-journal.tar.gpg
#
# Either everything is restored or nothing is. It fails without changes if the tables already exist.
set -euo pipefail

backup=$(realpath "${1:?Give the backup file}")
# Never fall back to backend/.env, which is the live database.
: "${DATABASE_URL:?is not set}" "${BACKUP_PASSPHRASE:?is not set}"
export DATABASE_URL

work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
cd "$(dirname "$0")/../backend"

gpg --batch --pinentry-mode loopback --passphrase-fd 3 --decrypt "$backup" \
  3<<<"$BACKUP_PASSPHRASE" | tar -C "$work" -xf -

# The first migration stops Supabase opening new tables to the browser (ADR 0001), so it must run
# before the tables are created. Its version record is replaced by the one in the backup.
uv run alembic upgrade 0001
{
  echo 'drop table public.alembic_version;'
  pg_restore --schema=public --no-owner --no-privileges --file=- "$work/public.dump"
  pg_restore --data-only --no-owner --file=- "$work/auth.dump"
} >"$work/restore.sql"
psql "$DATABASE_URL" --quiet --single-transaction --set=ON_ERROR_STOP=1 \
  --file="$work/restore.sql" >/dev/null

# Brings an older backup up to date with the code.
uv run alembic upgrade head
echo 'Restored.'
