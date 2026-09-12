from pathlib import Path
from datetime import timedelta
from django.core.exceptions import ImproperlyConfigured
from dotenv import load_dotenv
import os
import sys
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

# SECURITY WARNING: keep the secret key used in production secret!
SECRET_KEY = os.getenv('SECRET_KEY')

# SECURITY WARNING: don't run with debug turned on in production!
DEBUG = os.getenv('DEBUG', 'False') == 'True'

ALLOWED_HOSTS = os.getenv('ALLOWED_HOSTS', '').split(',')

CORS_ALLOWED_ORIGINS = ['http://localhost:5173', 'http://127.0.0.1:5173',]

DOMAIN = os.getenv('FRONTEND_URL', 'localhost:5173')

SITE_NAME = "StoryHub"

EMAIL_FRONTEND_PROTOCOL = "http" if DEBUG else "https"

# Authentction With Google
GOOGLE_CLIENT_ID = os.getenv('GOOGLE_CLIENT_ID')


# Application definition
INSTALLED_APPS = [
    'django.contrib.admin',
    'django.contrib.auth',
    'django.contrib.contenttypes',
    'django.contrib.sessions',
    'django.contrib.messages',
    'django.contrib.staticfiles',
    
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
    'django.contrib.sessions.middleware.SessionMiddleware',
    'django.middleware.common.CommonMiddleware',
    'django.middleware.csrf.CsrfViewMiddleware',
    'django.contrib.auth.middleware.AuthenticationMiddleware',
    'django.contrib.messages.middleware.MessageMiddleware',
    'django.middleware.clickjacking.XFrameOptionsMiddleware',
]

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

DATABASES = {
    'default': {
        'ENGINE': 'django.db.backends.postgresql',
        'NAME': required_env('DB_NAME'),
        'USER': required_env('DB_USER'),
        # Not required: a local server using peer or trust authentication takes
        # no password, and demanding one would break a perfectly valid setup.
        'PASSWORD': os.getenv('DB_PASSWORD', ''),
        # Empty means the Unix socket, which is what a local server uses.
        'HOST': os.getenv('DB_HOST', ''),
        'PORT': os.getenv('DB_PORT', '5432'),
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

MEDIA_URL = "/media/"

MEDIA_ROOT = BASE_DIR / "media"

# SMTP Contfiguration
EMAIL_BACKEND = 'django.core.mail.backends.smtp.EmailBackend'
EMAIL_HOST = 'smtp.gmail.com'
EMAIL_PORT = 587
EMAIL_USE_TLS = True
EMAIL_HOST_USER = os.getenv('EMAIL_USER')
EMAIL_HOST_PASSWORD = os.getenv('EMAIL_PASS')
# Unset, Django falls back to 'webmaster@localhost' — an address Gmail will not
# send from, so every activation and reset mail was going out mislabelled.
DEFAULT_FROM_EMAIL = os.getenv('EMAIL_USER') or 'no-reply@localhost'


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


# JWT Contfiguration
SIMPLE_JWT = {
    'AUTH_HEADER_TYPES': ('JWT', 'Bearer'),
    "ACCESS_TOKEN_LIFETIME": timedelta(minutes=60),
    "REFRESH_TOKEN_LIFETIME": timedelta(days=1),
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
# The rest of the hardening (SECURE_SSL_REDIRECT, SECURE_HSTS_SECONDS,
# SESSION_COOKIE_SECURE, CSRF_COOKIE_SECURE, ALLOWED_HOSTS and
# CORS_ALLOWED_ORIGINS from the environment) all assume HTTPS and a real
# domain. They belong to the deployment step — see docs/BACKEND-REVIEW.md §5.


# CACHE REDIS
CACHES = {
    "default": {
        "BACKEND": "django_redis.cache.RedisCache",
        "LOCATION": "redis://127.0.0.1:6379/1",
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
if TESTING:
    CACHES = {"default": {"BACKEND": "django.core.cache.backends.locmem.LocMemCache"}}
    # PBKDF2 is deliberately slow, which is right in production and pure waste
    # in a suite that creates a user per test: the 46 tests spent most of two
    # minutes hashing throwaway passwords. Only the speed changes — every test
    # still exercises the real authentication path.
    PASSWORD_HASHERS = ["django.contrib.auth.hashers.MD5PasswordHasher"]


# tell celery about Redis - same URL as CACHES setting
CELERY_BROKER_URL = 'redis://127.0.0.1:6379/2'
CELERY_RESULT_BACKEND = 'redis://127.0.0.1:6379/3'