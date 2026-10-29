from pathlib import Path
from datetime import timedelta
from celery.schedules import crontab
from django.core.exceptions import ImproperlyConfigured
from dotenv import load_dotenv
import os
import sys
from urllib.parse import parse_qsl, unquote, urlsplit
load_dotenv()


def required_env(name):
    """Read a setting that the process cannot start without.

    `os.getenv` returns None for a missing key, and None travels quietly: the
    server boots, and the first request that touches the database fails with a
    connection error that says nothing about the real cause. Behind gunicorn
    that surfaces as a 500 rather than a failure to start. Better to refuse to
    boot, and to say which key is missing.
    """
    value = os.getenv(name)
    if not value:
        raise ImproperlyConfigured(
            f"{name} is not set. The database connection needs it — "
            f"add it to your .env file."
        )
    return value

# True while the test suite is running, under either runner.
TESTING = "test" in sys.argv or os.getenv("PYTEST_VERSION") is not None


# Build paths inside the project like this: BASE_DIR / 'subdir'.
BASE_DIR = Path(__file__).resolve().parent.parent

# SECURITY WARNING: don't run with debug turned on in production!
DEBUG = os.getenv('DEBUG', 'False') == 'True'

SECRET_KEY = required_env('SECRET_KEY')


def env_list(name, default=''):
    """A comma-separated variable as a clean list. ''.split(',') gives [''],
    which is not "no hosts" but "one empty host" — and with DEBUG=False
    Django then answers every request with 400."""
    return [item.strip() for item in os.getenv(name, default).split(',') if item.strip()]

ALLOWED_HOSTS = env_list('ALLOWED_HOSTS')
# Render names the service's own address in this variable; allowing it keeps
# the *.onrender.com address working next to the real domain (for testing the
# new host before the domain is pointed at it).
if os.getenv('RENDER_EXTERNAL_HOSTNAME'):
    ALLOWED_HOSTS.append(os.environ['RENDER_EXTERNAL_HOSTNAME'])

# Which browser origins may call the API. With the front end served from the
# same domain this list is never consulted; it exists for development, where
# Vite runs on its own port.
CORS_ALLOWED_ORIGINS = env_list('CORS_ALLOWED_ORIGINS', 'http://localhost:5173,http://127.0.0.1:5173')

# Django 4+ refuses a POST (the admin's forms) from an origin it was not told
# to trust — scheme included.
CSRF_TRUSTED_ORIGINS = env_list('CSRF_TRUSTED_ORIGINS')

DOMAIN = os.getenv('FRONTEND_URL', 'localhost:5173')

SITE_NAME = "StoryHub"

# ── Hosting switches ─────────────────────────────────────────────────────────
# Both are off unless set, so a laptop and the VPS behave exactly as before.
#
# LEAN_HOSTING=1 — the site runs as ONE web process and nothing else, as on a
#   free container host: no Redis (the cache lives in memory), no Celery worker
#   (a task runs inline, in the request that queued it), and Django itself
#   serves the built front end and the static files (WhiteNoise), because
#   there is no Nginx in front.
# MEDIA_S3_BUCKET=<name> — uploads go to an S3-compatible bucket (Backblaze B2)
#   instead of the local disk, which such a host wipes on every restart.
#   See config/storage.py.
LEAN_HOSTING = os.getenv('LEAN_HOSTING') == '1'
MEDIA_S3_BUCKET = os.getenv('MEDIA_S3_BUCKET', '')

EMAIL_FRONTEND_PROTOCOL = "http" if DEBUG else "https"

# Authentction With Google
GOOGLE_CLIENT_ID = os.getenv('GOOGLE_CLIENT_ID')

# Django's default is "same-origin", which severs a page from any window it
# opens — and "Continue with Google" works by opening one: the popup hands the
# credential back through its link to the opener, and with the link cut it
# stays blank for ever. "same-origin-allow-popups" keeps the isolation from
# pages that open *us* and keeps the link to popups *we* open. Pages served by
# Django (every route but "/" and the files, on the VPS too) carry this header.
SECURE_CROSS_ORIGIN_OPENER_POLICY = 'same-origin-allow-popups'


# Application definition
INSTALLED_APPS = [
    'django.contrib.admin',
    'django.contrib.auth',
    'django.contrib.contenttypes',
    'django.contrib.sessions',
    'django.contrib.messages',
    'django.contrib.staticfiles',
    'django.contrib.sitemaps',
    
    # Third-party
    'djoser',
    'corsheaders',
    'django_redis',
    'django_filters',
    'rest_framework',
    'drf_spectacular',
    'django_extensions',
    'rest_framework_simplejwt',
    "django_cleanup.apps.CleanupConfig",
    'rest_framework_simplejwt.token_blacklist',
    
    # apps
    'apps.accounts',
    'apps.stories',
    'apps.comments',
    'apps.likes',
    'apps.bookmarks',
    'apps.follows',
    'apps.notifications',
]

MIDDLEWARE = [
    "corsheaders.middleware.CorsMiddleware",
    'django.middleware.security.SecurityMiddleware',
    'config.robots.NoIndexApiMiddleware',
    'django.contrib.sessions.middleware.SessionMiddleware',
    'django.middleware.common.CommonMiddleware',
    'django.middleware.csrf.CsrfViewMiddleware',
    'django.contrib.auth.middleware.AuthenticationMiddleware',
    'django.contrib.messages.middleware.MessageMiddleware',
    'django.middleware.clickjacking.XFrameOptionsMiddleware',
]

if LEAN_HOSTING:
    # Directly after SecurityMiddleware, so HSTS and the other security headers
    # are added to the files WhiteNoise answers too.
    MIDDLEWARE.insert(
        MIDDLEWARE.index('django.middleware.security.SecurityMiddleware') + 1,
        'whitenoise.middleware.WhiteNoiseMiddleware',
    )

# django-silk records every request — path, headers, body, SQL — and serves it
# all at /silk/ with no authentication of its own. That is a profiler, and a
# profiler belongs in development only. It is appended here rather than listed
# above so there is exactly one condition to read.
# `not TESTING` as well as DEBUG: silk records every request into its own
# tables and trims them as it goes, so it issues a varying number of queries of
# its own inside the test process. That made the comments N+1 test measure the
# profiler instead of the code — the count drifted by one in either direction
# between runs, for reasons that had nothing to do with the query being tested.
# A profiler has no business inside a test run, the same way the development
# cache does not.
if DEBUG and not TESTING:
    INSTALLED_APPS.append('silk')
    MIDDLEWARE.append('silk.middleware.SilkyMiddleware')

ROOT_URLCONF = 'config.urls'

AUTH_USER_MODEL = "accounts.User"

# Ships with Django for exactly this purpose: it checks the password and
# returns the user even when `is_active` is False, leaving the caller to decide
# what that means. Sign-in uses it to tell "wrong password" apart from "correct
# password, account not activated" without checking the password twice.
#
# Nothing else loosens as a result: the admin's own login form rejects inactive
# users itself, and SimpleJWT's CHECK_USER_IS_ACTIVE refuses their tokens on
# every request.
AUTHENTICATION_BACKENDS = ["django.contrib.auth.backends.AllowAllUsersModelBackend"]

TEMPLATES = [
    {
        'BACKEND': 'django.template.backends.django.DjangoTemplates',
        'DIRS': [],
        'APP_DIRS': True,
        'OPTIONS': {
            'context_processors': [
                'django.template.context_processors.request',
                'django.contrib.auth.context_processors.auth',
                'django.contrib.messages.context_processors.messages',
            ],
        },
    },
]

WSGI_APPLICATION = 'config.wsgi.application'


# Database
# https://docs.djangoproject.com/en/6.0/ref/settings/#databases

def database_from_url(url):
    """The pieces of a `postgresql://user:password@host:port/name?options` URL.

    A managed database (Neon) hands out its connection as one such string, and
    pasting one value is harder to get wrong than copying five. The query
    string carries libpq options — `sslmode=require`, which such a service
    insists on — and goes into OPTIONS as it is.
    """
    parts = urlsplit(url)
    return {
        'NAME': unquote(parts.path.lstrip('/')),
        'USER': unquote(parts.username or ''),
        'PASSWORD': unquote(parts.password or ''),
        'HOST': parts.hostname or '',
        'PORT': str(parts.port or 5432),
        'OPTIONS': dict(parse_qsl(parts.query)),
    }


# DATABASE_URL, if present, wins; otherwise the separate DB_* variables, which
# is how the laptop and the VPS have always been configured.
if os.getenv('DATABASE_URL'):
    _database_settings = database_from_url(os.environ['DATABASE_URL'].strip())
else:
    _database_settings = {
        'NAME': required_env('DB_NAME'),
        'USER': required_env('DB_USER'),
        # Not required: a local server using peer or trust authentication takes
        # no password, and demanding one would break a perfectly valid setup.
        'PASSWORD': os.getenv('DB_PASSWORD', ''),
        # Empty means the Unix socket, which is what a local server uses.
        'HOST': os.getenv('DB_HOST', ''),
        'PORT': os.getenv('DB_PORT', '5432'),
    }

DATABASES = {
    'default': {
        'ENGINE': 'django.db.backends.postgresql',
        **_database_settings,
        # SQLite opened a file; PostgreSQL opens a TCP connection and performs
        # an authentication handshake. Django's default of 0 does that on every
        # single request. Holding the connection for a minute is where the cost
        # of the migration is actually paid back.
        #
        # Zero under test: the runner drops the test database at the end, and a
        # connection still held open can stop it from being dropped.
        'CONN_MAX_AGE': 0 if TESTING else 60,
        # Reused connections can be closed at the far end — by the server, an
        # idle timeout, or a pooler. Without this the first query on a stale
        # connection is the one that fails.
        'CONN_HEALTH_CHECKS': True,
    }
}

# Password validation
# https://docs.djangoproject.com/en/6.0/ref/settings/#auth-password-validators

AUTH_PASSWORD_VALIDATORS = [
    {
        'NAME': 'django.contrib.auth.password_validation.UserAttributeSimilarityValidator',
    },
    {
        'NAME': 'django.contrib.auth.password_validation.MinimumLengthValidator',
    },
    {
        'NAME': 'django.contrib.auth.password_validation.CommonPasswordValidator',
    },
    {
        'NAME': 'django.contrib.auth.password_validation.NumericPasswordValidator',
    },
]


# Internationalization
# https://docs.djangoproject.com/en/6.0/topics/i18n/

LANGUAGE_CODE = 'en-us'

TIME_ZONE = 'UTC'

USE_I18N = True

USE_TZ = True


# Static files (CSS, JavaScript, Images)
# https://docs.djangoproject.com/en/6.0/howto/static-files/

STATIC_URL = 'static/'

# Where `collectstatic` gathers the admin's CSS/JS on the server; Nginx serves
# this folder directly. Never used in development (runserver serves them).
STATIC_ROOT = BASE_DIR / 'staticfiles'

# The built front end, which Django serves for story and writer pages with a
# page-specific <head> (see config/shell.py). Same layout on the laptop and
# on the server: backend/ and frontend/ side by side.
SPA_INDEX = Path(os.getenv('SPA_INDEX', BASE_DIR.parent / 'frontend' / 'dist' / 'index.html'))

MEDIA_URL = "/media/"

# On the server this points outside the repository, so a fresh clone or a
# reset never touches the uploads. Unset (development) it stays beside the code.
MEDIA_ROOT = Path(os.getenv('MEDIA_ROOT', BASE_DIR / "media"))

# Where an upload is *stored* (the address stays /media/… either way).
STORAGES = {
    "default": {"BACKEND": "django.core.files.storage.FileSystemStorage"},
    "staticfiles": {"BACKEND": "django.contrib.staticfiles.storage.StaticFilesStorage"},
}

if MEDIA_S3_BUCKET:
    from botocore.config import Config

    # Values pasted into a dashboard often carry a trailing space or newline,
    # and an endpoint is easy to paste without its "https://".
    MEDIA_S3_BUCKET = MEDIA_S3_BUCKET.strip()
    _s3_endpoint = os.environ['MEDIA_S3_ENDPOINT'].strip()
    if '://' not in _s3_endpoint:
        _s3_endpoint = 'https://' + _s3_endpoint

    STORAGES["default"] = {
        "BACKEND": "config.storage.MediaBucketStorage",
        "OPTIONS": {
            "bucket_name": MEDIA_S3_BUCKET,
            "endpoint_url": _s3_endpoint,
            "region_name": os.getenv('MEDIA_S3_REGION', '').strip() or None,
            "access_key": os.environ['MEDIA_S3_KEY_ID'].strip(),
            "secret_key": os.environ['MEDIA_S3_APP_KEY'].strip(),
            # The bucket is private: reads go through signed, expiring links
            # (config/hosting.py); no per-object ACLs (Backblaze has none).
            "default_acl": None,
            "querystring_auth": True,
            # Never overwrite: an upload that collides gets a new name, the way
            # the disk storage behaves, so nobody's picture replaces another's.
            "file_overwrite": False,
            "signature_version": "s3v4",
            # boto3 now adds CRC32 checksums to every request; they are sent
            # in a way Backblaze's S3 API has rejected. Only when required.
            "client_config": Config(
                request_checksum_calculation="when_required",
                response_checksum_validation="when_required",
            ),
        },
    }

if LEAN_HOSTING:
    # No Nginx: Django answers for the built front end and for /static/.
    # Content-hashed files (/assets/…, collectstatic's manifest names) are
    # immutable for a year; the few files a browser must re-check each time
    # (the service worker, the manifest) are never cached.
    STORAGES["staticfiles"] = {
        "BACKEND": "whitenoise.storage.CompressedManifestStaticFilesStorage",
    }
    WHITENOISE_ROOT = SPA_INDEX.parent
    WHITENOISE_INDEX_FILE = False      # "/" is the shell view's, not a file
    WHITENOISE_MIMETYPES = {".webmanifest": "application/manifest+json"}
    WHITENOISE_IMMUTABLE_FILE_TEST = lambda path, url: url.startswith("/assets/")

    def _never_cached(headers, path, url):
        if url in ("/sw.js", "/registerSW.js", "/manifest.webmanifest", "/index.html"):
            headers["Cache-Control"] = "no-cache"

    WHITENOISE_ADD_HEADERS_FUNCTION = _never_cached
    # The platform's health check calls the container over plain HTTP.
    SECURE_REDIRECT_EXEMPT = [r"^healthz$"]


# SMTP configuration. The host has a default on purpose: unset, smtplib is
# handed None, never connects, and every mail task dies with the misleading
# "please run connect() first" — which is exactly what happened on the first
# server, whose .env had no EMAIL_HOST.
EMAIL_BACKEND = 'django.core.mail.backends.smtp.EmailBackend'
EMAIL_HOST = os.getenv('EMAIL_HOST', 'smtp.gmail.com')
EMAIL_PORT = int(os.getenv('EMAIL_PORT', 587))
EMAIL_USE_TLS = True
EMAIL_HOST_USER = os.getenv('EMAIL_USER')
EMAIL_HOST_PASSWORD = os.getenv('EMAIL_PASS')
# The address on the envelope. Its own variable, because with a relay such as
# Resend the SMTP user is a fixed word ("resend") and not an address, and the
# sender must be on our own domain — that is what SPF/DKIM/DMARC vouch for.
# Falling back to EMAIL_USER keeps a Gmail-relay setup working unchanged;
# unset both and Django would use 'webmaster@localhost', which no relay sends.
DEFAULT_FROM_EMAIL = os.getenv('DEFAULT_FROM_EMAIL') or os.getenv('EMAIL_USER') or 'no-reply@localhost'
SERVER_EMAIL = DEFAULT_FROM_EMAIL

# With a Resend key, send through its HTTPS API instead of SMTP — a free
# container host blocks the SMTP ports (see config/mail.py). Unset, SMTP.
RESEND_API_KEY = os.getenv('RESEND_API_KEY', '').strip()
if RESEND_API_KEY:
    EMAIL_BACKEND = 'config.mail.ResendApiBackend'


# DRF Contfiguration
REST_FRAMEWORK = {
    'DEFAULT_AUTHENTICATION_CLASSES': [
        'rest_framework_simplejwt.authentication.JWTAuthentication'
    ],
    'DEFAULT_FILTER_BACKENDS': [
        'django_filters.rest_framework.DjangoFilterBackend'
    ],
    'DEFAULT_SCHEMA_CLASS': 'drf_spectacular.openapi.AutoSchema',
    'DEFAULT_PAGINATION_CLASS': 'rest_framework.pagination.PageNumberPagination',
    'PAGE_SIZE': 10,
    # Nothing limited how fast a caller could hit the API, so guessing a
    # password or a Google token cost an attacker nothing but time. The user
    # rate is deliberately generous: the app itself polls notifications every
    # 15s and the feed every 45s.
    'DEFAULT_THROTTLE_CLASSES': [
        'rest_framework.throttling.AnonRateThrottle',
        'rest_framework.throttling.UserRateThrottle',
        'rest_framework.throttling.ScopedRateThrottle',
    ],
    'DEFAULT_THROTTLE_RATES': {
        'anon': '120/min',
        'user': '300/min',
        # Endpoints that trade a secret for a session get their own, tighter budget.
        'auth': '10/min',
    },
}


# SPECTACULAR Contfiguration
SPECTACULAR_SETTINGS = {
    'TITLE': 'StoryHub API',
    'DESCRIPTION': 'StoryHub endpoints',
    'VERSION': '1.0.0',
    'SERVE_INCLUDE_SCHEMA': False, 
    # OTHER SETTINGS
}


# JWT configuration. The access token is short-lived; the refresh token is
# rotated on every use (and the used one blacklisted), so its lifetime is
# the longest a reader may stay *away* before signing in again — thirty
# days, like most apps — while an active reader is never signed out.
SIMPLE_JWT = {
    'AUTH_HEADER_TYPES': ('JWT', 'Bearer'),
    "ACCESS_TOKEN_LIFETIME": timedelta(minutes=60),
    "REFRESH_TOKEN_LIFETIME": timedelta(days=30),
    "ROTATE_REFRESH_TOKENS": True,
    "BLACKLIST_AFTER_ROTATION": True,
}


# DJOSER Contfiguration
DJOSER = {
    'TOKEN_MODEL': None,
    "PASSWORD_RESET_CONFIRM_RETYPE": True,
    "SET_PASSWORD_RETYPE": True,
    "SEND_ACTIVATION_EMAIL": True,
    "ACTIVATION_URL": "activate/{uid}/{token}",
    "PASSWORD_RESET_CONFIRM_URL": "reset-password/{uid}/{token}",
    "SERIALIZERS" : {
        "user_create": "apps.accounts.serializers.CustomUserCreateSerializer",
        "user": "apps.accounts.serializers.CustomUserSerializer",
        "current_user" : "apps.accounts.serializers.CustomUserSerializer",
    },
    "EMAIL": {
        "activation": "apps.accounts.djoser_services.CeleryActivationEmail",
        "password_reset": "apps.accounts.djoser_services.CeleryPasswordResetEmail",
    },
}


# Security headers.
# Both are safe in every environment, which is why they are unconditional.
# `nosniff` matters most for /media/: it stops a browser from second-guessing
# the declared type of an uploaded file and rendering it as HTML.
SECURE_CONTENT_TYPE_NOSNIFF = True
X_FRAME_OPTIONS = "DENY"

if not DEBUG and not TESTING:
    # `and not TESTING`: the test client speaks plain HTTP and never sets the
    # forwarded-proto header below, so with DEBUG=False (the same as
    # production — the correct thing for CI to run under) every test request
    # was redirected 301 before it ever reached a view. Invisible locally
    # only because DEBUG=True in .env masked it.
    #
    # Nginx ends the TLS connection and talks plain HTTP to gunicorn, so Django
    # only knows a request was HTTPS by this header. Without it SSL_REDIRECT
    # would redirect forever.
    SECURE_PROXY_SSL_HEADER = ('HTTP_X_FORWARDED_PROTO', 'https')
    SECURE_SSL_REDIRECT = True
    # Browsers remember "HTTPS only" for a year. Safe because SSL_REDIRECT
    # already makes plain HTTP unreachable.
    SECURE_HSTS_SECONDS = 31536000
    SECURE_HSTS_INCLUDE_SUBDOMAINS = True
    SESSION_COOKIE_SECURE = True
    CSRF_COOKIE_SECURE = True


# One Redis, three databases: 1 cache, 2 Celery queue, 3 Celery results.
REDIS_URL = os.getenv('REDIS_URL', 'redis://127.0.0.1:6379')

# CACHE REDIS
CACHES = {
    "default": {
        "BACKEND": "django_redis.cache.RedisCache",
        "LOCATION": f"{REDIS_URL}/1",
        "OPTIONS": {
            "CLIENT_CLASS": "django_redis.client.DefaultClient",
        }
    }
}

# Tests must not share the development cache. Two things leak through it:
# the cached category list (a test would read whatever the dev server cached),
# and throttle counters (a rate limit hit by hand would fail the next test run,
# and a test run would lock the developer out of their own login endpoint).
# Django rebuilds the database for a test run; the cache deserves the same.
if LEAN_HOSTING:
    # No Redis here. The cache holds the category list and the throttle
    # counters; in memory, per process, both are merely less shared — fine for
    # a site that runs two workers.
    CACHES = {"default": {"BACKEND": "django.core.cache.backends.locmem.LocMemCache"}}
    # And no worker to hand tasks to: run each one inline, in the request that
    # queued it (the activation e-mail, the follower notifications). A failing
    # task is logged by Celery and does not turn the request into a 500.
    CELERY_TASK_ALWAYS_EAGER = True

if TESTING:
    CACHES = {"default": {"BACKEND": "django.core.cache.backends.locmem.LocMemCache"}}
    # Uploads made by tests land in a scratch folder, never among real media.
    import atexit, shutil, tempfile
    MEDIA_ROOT = Path(tempfile.mkdtemp(prefix="storyhub-test-media-"))
    atexit.register(shutil.rmtree, MEDIA_ROOT, ignore_errors=True)
    # PBKDF2 is deliberately slow, which is right in production and pure waste
    # in a suite that creates a user per test: the 46 tests spent most of two
    # minutes hashing throwaway passwords. Only the speed changes — every test
    # still exercises the real authentication path.
    PASSWORD_HASHERS = ["django.contrib.auth.hashers.MD5PasswordHasher"]
    # Tasks run inline, in the test's own process: no broker to reach, and
    # what a task did can be asserted right after the call that queued it.
    CELERY_TASK_ALWAYS_EAGER = True
    CELERY_TASK_EAGER_PROPAGATES = True


# tell celery about Redis - same URL as CACHES setting
CELERY_BROKER_URL = f'{REDIS_URL}/2'
CELERY_RESULT_BACKEND = f'{REDIS_URL}/3'

# Periodic work. Celery's own beat scheduler reads this table — no extra
# package, no database table. The worker is started with `-B` so beat runs
# inside it; that is right for exactly one worker process, which is what a
# single server runs. A second worker would need beat moved to its own
# process, or every job would run twice.
CELERY_BEAT_SCHEDULE = {
    "delete-orphaned-story-images": {
        "task": "apps.stories.tasks.delete_orphaned_story_images",
        # 04:00 UTC, the quietest hour for the site's readers.
        "schedule": crontab(hour=4, minute=0),
    },
}
