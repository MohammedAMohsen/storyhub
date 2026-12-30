#!/bin/sh
# Start the web process. A free instance sleeps after 15 idle minutes and
# starts this script again on the next visit, so everything here must be fast
# and safe to repeat.
#
# Migrations and the default pictures are handled inside gunicorn's start-up
# (gunicorn.conf.py), so that Django is loaded once rather than once per step.
set -e

exec gunicorn config.wsgi:application \
    --config /app/gunicorn.conf.py \
    --bind "0.0.0.0:${PORT:-10000}"
