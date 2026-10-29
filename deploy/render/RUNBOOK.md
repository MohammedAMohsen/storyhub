# Moving StoryHub from the VPS to free hosting

Why: the VPS costs money every month for a site with almost no traffic. The
free stack below costs nothing and keeps the same address.

```
visitor ─► Render (free web service, one container: Django + built React app)
              ├─► Neon (free PostgreSQL)           — the data
              ├─► Backblaze B2 (private bucket)    — uploaded pictures, via signed links
              └─► Resend (HTTPS API)               — e-mail; SMTP ports are blocked on free Render
UptimeRobot pings /healthz every 5 minutes         — keeps the service awake
```

The repository is not changed for the VPS: every difference is behind a switch
that is off by default (`LEAN_HOSTING`, `MEDIA_S3_BUCKET`, `DATABASE_URL` — see
"Hosting switches" in `backend/config/settings.py`). `main` keeps deploying to
the VPS exactly as before until the day it is shut down.

## What is different on this host, and why

| Topic | VPS | Free hosting |
|---|---|---|
| Web server | Nginx → gunicorn | gunicorn alone; WhiteNoise serves the built front end and `/static/` |
| Uploads | disk, `/srv/storyhub/media` | private B2 bucket; `/media/<name>` redirects to a signed link (valid 1 h), so stored story HTML is untouched |
| Background jobs | Celery worker + beat | none: tasks run inline in the request (e-mail, follower notifications) |
| E-mail | Resend over SMTP | Resend over its HTTPS API (`config/mail.py`) — free Render blocks outbound SMTP ports 25/465/587 |
| Cache | Redis | in memory, per process |
| Nightly orphan-image sweep | Celery beat, 04:00 | not run (see "Not carried over") |
| Database | local PostgreSQL | Neon, via `DATABASE_URL` |
| Idle | always on | sleeps after 15 min without traffic; the uptime ping prevents it |

## Not carried over

- **Orphan-image sweep.** An upload abandoned before its story is saved stays
  in the bucket. The images are tiny (100–200 KB); the bucket has 10 GB free.
  If it ever matters, run `python manage.py shell -c "from
  apps.stories.tasks import delete_orphaned_story_images as t; print(t())"`
  with the production environment, or schedule it from GitHub Actions.
- **Nightly backups.** `backup.sh` ran on the VPS. After the move, Neon keeps
  its own point-in-time history (check the window on the free plan) and the
  bucket is the only copy of the pictures. Take a manual dump now and then:
  `pg_dump "$DATABASE_URL" -Fc --no-owner --no-acl > storyhub.dump`.

## Cut-over, in order

1. **Neon**: create a project (region AWS Frankfurt); copy the connection string.
2. **B2**: create a *private* bucket for media (not the backups bucket) and an
   application key restricted to it; note the S3 endpoint and the region. (A
   public bucket would need a payment method on the account; signed links do not.)
3. **Render**: New → Blueprint → this repository, branch `free-hosting`. Fill in
   the `sync: false` values. Wait for the first deploy; open
   `https://<service>.onrender.com/healthz`.
4. **Rehearsal** with a copy of the real data (the site on the VPS keeps running):
   - on the VPS: `sudo -u storyhub -H bash /srv/storyhub/app/deploy/backup.sh`, then
     fetch the newest dump from `/srv/storyhub/backups/`;
   - restore it into Neon (`pg_restore --clean --if-exists --no-owner --no-acl
     -d "$DATABASE_URL" storyhub-YYYY-MM-DD.dump`);
   - copy the uploads into the media bucket (`rclone copy /srv/storyhub/media
     b2media:<bucket>`);
   - sign in with a real account on the `onrender.com` address; open a story with
     a cover, a profile, the admin.
5. **Switch**: repeat the dump, restore and media copy once more so nothing
   written in between is lost, then change DNS at Porkbun (apex `A` and `www`
   `CNAME`, as Render shows after adding the custom domains). Leave `MX` and
   `TXT` records alone — they carry the mail setup.
6. **Monitor**: point UptimeRobot at `https://storyhubapp.com/healthz`.
7. **Wait a week** with the VPS untouched as the way back, then cancel it.

## Way back

Until the VPS is cancelled, undoing the switch is one DNS change. The data
written on Neon after the switch would have to be dumped and restored onto the
VPS first — so do not leave the VPS and Neon both accepting writes.
