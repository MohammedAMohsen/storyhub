"""How the web process starts on the free instance (see start.sh).

A free instance has a tenth of a CPU, and importing Django there takes tens
of seconds. Separate `manage.py` commands each paid for that import before the
server paid for it again, once per worker. Here it is imported once, in the
master: the start-up jobs run on that copy and the worker is forked from it.
"""

preload_app = True

# One process, four threads: the same four requests at once as before, with
# less memory and one shared in-memory cache.
workers = 1
threads = 4

timeout = 60
# gunicorn's heartbeat files belong in memory, not on the container's disk.
worker_tmp_dir = "/dev/shm"
accesslog = "-"
errorlog = "-"


def on_starting(server):
    """Runs once, after Django is loaded and before the port is opened."""
    from django.core.management import call_command
    from django.db import connections

    # A no-op when there are no new migrations. Fatal on failure: serving a
    # site whose schema does not match its code is worse than not starting.
    call_command("migrate", interactive=False)

    # Put the two default pictures in the media bucket if they are missing.
    # Not fatal: a bucket hiccup should not keep the whole site down.
    try:
        call_command("seed_media_defaults")
    except Exception:
        server.log.exception("seed_media_defaults failed; continuing")

    # A connection opened here must not be shared with the forked worker.
    connections.close_all()
