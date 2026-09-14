#!/usr/bin/env bash
# Update the live site to the latest main. On the server, as the admin user:
#   sudo bash /srv/storyhub/app/deploy/deploy.sh
#
# Everything is inside one function that is called on the last line. bash
# reads a script as it runs it, and `git pull` replaces this very file
# midway — with the steps at top level, a run would carry on with whatever
# bytes the *old* file had at that offset (the first deploy skipped a step
# added that same day for exactly this reason). A function is parsed whole
# before it runs, so the copy in memory is the one that finishes.
set -euo pipefail

APP=/srv/storyhub/app
RUN_AS="sudo -u storyhub -H"

deploy() {
    echo "→ pulling"
    $RUN_AS git -C "$APP" pull --ff-only

    echo "→ backend: dependencies, migrations, default media, static files"
    $RUN_AS "$APP/backend/.venv/bin/pip" install -q -r "$APP/backend/requirements.txt"
    $RUN_AS bash -c "cd '$APP/backend' \
        && .venv/bin/python manage.py migrate --noinput \
        && .venv/bin/python manage.py seed_media_defaults \
        && .venv/bin/python manage.py collectstatic --noinput | tail -1"

    echo "→ frontend: build"
    $RUN_AS bash -c "cd '$APP/frontend' && npm ci --no-audit --no-fund && npm run build"

    echo "→ restarting services"
    systemctl restart storyhub-web storyhub-worker
    systemctl is-active storyhub-web storyhub-worker

    # git is asked as the repository's owner: root running git in a folder it
    # does not own is refused as "dubious ownership".
    echo "✓ deployed $($RUN_AS git -C "$APP" rev-parse --short HEAD)"
}

deploy "$@"
