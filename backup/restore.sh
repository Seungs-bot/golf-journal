#!/usr/bin/env bash
# Restores a backup into an empty Supabase database. See docs/deployment.md.
# Usage: DATABASE_URL=... BACKUP_PASSPHRASE=... restore.sh golf-journal.tar.gpg
#
# The data is restored completely or not at all. It is refused if the tables already exist.
set -euo pipefail

backup=$(realpath "${1:?Give the backup file}")
# Never fall back to backend/.env, which is the live database.
: "${DATABASE_URL:?is not set}" "${BACKUP_PASSPHRASE:?is not set}"
export DATABASE_URL
# The migrations load all the settings but use only the database, so a new computer needs no .env.
export SUPABASE_URL=http://unused FRONTEND_ORIGIN=http://unused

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
if ! uv run alembic upgrade head; then
  echo 'The data is restored, but updating it to the current code failed (see above).' >&2
  echo 'Do not restore again. Fix the cause, then run "uv run alembic upgrade head" in backend/.' >&2
  exit 1
fi
echo 'Restored.'
