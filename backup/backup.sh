#!/usr/bin/env bash
# Prints an encrypted backup of the database.
# Usage: DATABASE_URL=... BACKUP_PASSPHRASE=... backup.sh >golf-journal.tar.gpg
#
# DATABASE_URL must be the session pooler or a direct connection. pg_dump must be at least as new
# as the database, including the number after the dot. An older one wrote a backup of Postgres 17.12
# that could not be restored.
set -euo pipefail

: "${DATABASE_URL:?is not set}" "${BACKUP_PASSPHRASE:?is not set}"

work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT

pg_dump "$DATABASE_URL" --format=custom --schema=public --file="$work/public.dump"
# Supabase's record of who each Google account is. Without it, golfers who sign in to a restored
# database would get a new id and not find their own data.
pg_dump "$DATABASE_URL" --format=custom --data-only --strict-names \
  --table=auth.users --table=auth.identities --file="$work/auth.dump"

tar -C "$work" -cf - public.dump auth.dump |
  gpg --batch --pinentry-mode loopback --passphrase-fd 3 --symmetric --cipher-algo AES256 \
    3<<<"$BACKUP_PASSPHRASE"
