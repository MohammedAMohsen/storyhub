# Restoring StoryHub from backup

What exists, where (made nightly by `deploy/backup.sh`, 03:30 server time):

| What | On the server | Off the server (Backblaze B2, bucket `storyhub-backups-404`) |
|---|---|---|
| Database dumps (`pg_dump -Fc`) | `/srv/storyhub/backups/storyhub-YYYY-MM-DD.dump` — last 7, plus `weekly-*.dump` — last 4 | `db/` — the same files |
| Uploads | `/srv/storyhub/media` (the originals) | `media/` — an incremental mirror |

Rehearsed on 2026-09-16: dump restored into a scratch database, row counts
matched the live one (6 stories, 10 users, 8 comments), `rclone check` on
media reported 0 differences.

## A. A table was damaged / rows were deleted by mistake (server is fine)

Restore into a scratch database, look, then copy what is needed:

```bash
sudo -u postgres createdb -O storyhub storyhub_restore
sudo -u storyhub -H cat /srv/storyhub/backups/storyhub-2026-09-16.dump \
  | sudo -u postgres pg_restore --no-owner --no-acl -d storyhub_restore
sudo -u postgres psql -d storyhub_restore          # inspect
# ... copy rows across with INSERT ... SELECT via dblink, or pg_dump -t table ...
sudo -u postgres dropdb storyhub_restore
```

## B. Full restore onto a new server

1. Build the server as in `docs/LAUNCH.md` phase 3 up to and including
   `.env` (same `SECRET_KEY` if you have it — sessions and tokens survive;
   a new one only signs everyone out).
2. Get the files back from B2 (rclone configured as in phase 5):
   ```bash
   sudo -u storyhub -H rclone copy b2:storyhub-backups-404/db /srv/storyhub/backups
   sudo -u storyhub -H rclone sync b2:storyhub-backups-404/media /srv/storyhub/media
   ```
3. Load the newest dump into the (empty) database, then let Django confirm
   the schema is current:
   ```bash
   sudo systemctl stop storyhub-web storyhub-worker
   sudo -u storyhub -H cat /srv/storyhub/backups/storyhub-YYYY-MM-DD.dump \
     | sudo -u postgres pg_restore --no-owner --no-acl -d storyhub
   sudo -u storyhub -H bash -c 'cd /srv/storyhub/app/backend && .venv/bin/python manage.py migrate --check'
   sudo systemctl start storyhub-web storyhub-worker
   ```
4. Check: open the site, open a story with a cover, log in.

## Notes

- Dumps are made with `--no-owner --no-acl`, so they load under any role.
- `pg_restore` of a custom-format dump into a database that already has
  the tables needs `--clean --if-exists`; into an empty one it does not.
- The B2 bucket keeps prior versions of overwritten/deleted files by
  default; a file deleted from media by mistake is recoverable from the
  bucket's version history within the lifecycle window.
