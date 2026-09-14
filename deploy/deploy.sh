#!/usr/bin/env bash
# Update the live site to the latest main. On the server, as the admin user:
#   sudo bash /srv/storyhub/app/deploy/deploy.sh
set -euo pipefail

APP=/srv/storyhub/app
RUN_AS="sudo -u storyhub -H"

echo "→ pulling"
$RUN_AS git -C "$APP" pull --ff-only

echo "→ backend: dependencies, migrations, static files"
$RUN_AS "$APP/backend/.venv/bin/pip" install -q -r "$APP/backend/requirements.txt"
$RUN_AS bash -c "cd '$APP/backend' && .venv/bin/python manage.py migrate --noinput && .venv/bin/python manage.py seed_media_defaults && .venv/bin/python manage.py collectstatic --noinput"

echo "→ frontend: build"
$RUN_AS bash -c "cd '$APP/frontend' && npm ci --no-audit --no-fund && npm run build"

echo "→ restarting services"
systemctl restart storyhub-web storyhub-worker
systemctl --no-pager --lines=0 status storyhub-web storyhub-worker
echo "✓ deployed $(git -C "$APP" rev-parse --short HEAD)"
