#!/bin/sh
# Start the web process. A free instance sleeps after 15 idle minutes and
# starts this script again on the next visit, so everything here must be fast
# and safe to repeat.
set -e

# Apply any new migrations (a no-op when there are none). Fatal on failure:
# serving a site whose schema does not match its code is worse than not starting.
python manage.py migrate --noinput

# Put the two default pictures in the media bucket if they are missing. Not
# fatal: a bucket hiccup should not keep the whole site down.
python manage.py seed_media_defaults || echo "seed_media_defaults failed; continuing"

# Two workers with two threads each fit in a free instance's 512 MB.
# --worker-tmp-dir: gunicorn's heartbeat files belong in memory, not on the
# container's disk.
exec gunicorn config.wsgi:application \
    --bind "0.0.0.0:${PORT:-10000}" \
    --workers 2 --threads 2 \
    --timeout 60 \
    --worker-tmp-dir /dev/shm \
    --access-logfile - --error-logfile -
