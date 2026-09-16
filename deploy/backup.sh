#!/usr/bin/env bash
# Nightly backup. Run as the `storyhub` user by storyhub-backup.timer; by hand:
#   sudo systemctl start storyhub-backup.service && journalctl -u storyhub-backup -n 3
#
# Two things are worth anything on this server: the database and the uploads.
# The database is dumped (compressed, custom format, so a single table can be
# restored on its own) and the last 7 nightly + 4 weekly dumps are kept here;
# the uploads are not copied on this disk at all — the originals already live
# on it, and a nightly tarball of a growing media folder is how a disk fills.
# Both go off the server with rclone: the dump folder mirrored as is, the media
# folder synced incrementally, so only new and changed files ever travel.
set -euo pipefail

APP=/srv/storyhub/app
BACKUPS=/srv/storyhub/backups
REMOTE=b2:storyhub-backups-404
KEEP_DAILY=7
KEEP_WEEKLY=4

# One value out of the app's .env. Not `source`d: the file holds values such
# as `StoryHub <hello@…>` that bash would read as a redirection.
env_value() { grep -E "^$1=" "$APP/backend/.env" | tail -n 1 | cut -d= -f2-; }

DB_NAME=$(env_value DB_NAME)
DB_USER=$(env_value DB_USER)
DB_HOST=$(env_value DB_HOST); DB_HOST=${DB_HOST:-localhost}
DB_PORT=$(env_value DB_PORT); DB_PORT=${DB_PORT:-5432}
MEDIA_ROOT=$(env_value MEDIA_ROOT); MEDIA_ROOT=${MEDIA_ROOT:-$APP/backend/media}
export PGPASSWORD; PGPASSWORD=$(env_value DB_PASSWORD)

mkdir -p "$BACKUPS"
chmod 700 "$BACKUPS"

stamp=$(date +%F)
dump="$BACKUPS/storyhub-$stamp.dump"

# Written to a temp name and renamed, so a dump that died halfway is never
# mistaken for a good one. --no-owner/--no-acl: restorable under any role.
pg_dump -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -Fc --no-owner --no-acl "$DB_NAME" > "$dump.part"
mv "$dump.part" "$dump"

# Sunday's dump is also kept as that week's.
if [ "$(date +%u)" = 7 ]; then
    cp "$dump" "$BACKUPS/weekly-$stamp.dump"
fi

# Keep the newest N of each kind; delete the rest. `find`, not `ls`: with no
# match ls exits 2, and under `set -e -o pipefail` that ended the whole run
# — silently, on the first night, when there was no weekly dump yet.
prune() {
    find "$BACKUPS" -maxdepth 1 -name "$1" -printf '%T@ %p\n' \
        | sort -rn | tail -n +"$(($2 + 1))" | cut -d' ' -f2- | xargs -r rm --
}
prune 'storyhub-*.dump' "$KEEP_DAILY"
prune 'weekly-*.dump' "$KEEP_WEEKLY"

# Off the server. `sync` makes the remote match the local folder, so the
# pruning above bounds the remote too.
rclone sync "$BACKUPS" "$REMOTE/db" --quiet
rclone sync "$MEDIA_ROOT" "$REMOTE/media" --quiet

echo "✓ backup $stamp: db $(du -h "$dump" | cut -f1), media $(find "$MEDIA_ROOT" -type f | wc -l) files, $(ls "$BACKUPS" | wc -l) dumps kept"
