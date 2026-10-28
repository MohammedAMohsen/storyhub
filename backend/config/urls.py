from django.contrib import admin
from django.contrib.sitemaps.views import sitemap
from django.views.decorators.cache import cache_page
from django.urls import path, re_path, include
from django.conf import settings
from django.conf.urls.static import static
from rest_framework.routers import DefaultRouter
from apps.accounts.views import CustomUserViewSet, ThrottledTokenObtainPairView
from config.sitemaps import SITEMAPS
from config.hosting import healthz, media_redirect
from config.shell import app_shell, home_shell, story_shell, writer_shell
from drf_spectacular.views import SpectacularAPIView, SpectacularRedocView, SpectacularSwaggerView


router = DefaultRouter()
router.register("users", CustomUserViewSet, basename="user")

urlpatterns = [
    path('admin/', admin.site.urls),
    # For crawlers. Nginx proxies exactly this path to gunicorn; an hour in the
    # cache keeps a burst of bots from walking the stories table each time.
    path('sitemap.xml', cache_page(60 * 60)(sitemap), {'sitemaps': SITEMAPS}, name='sitemap'),
    path("auth/", include(router.urls)),
    # Listed before djoser's include so the throttled view wins the match.
    path('auth/jwt/create/', ThrottledTokenObtainPairView.as_view(), name='jwt-create'),
    path('auth/', include('djoser.urls.jwt')),
    path("api/", include('apps.accounts.urls')),
    path("api/", include('apps.stories.urls')),
    path("api/", include('apps.comments.urls')),
    path("api/", include('apps.likes.urls')),
    path("api/", include('apps.bookmarks.urls')),
    path("api/", include('apps.follows.urls')),
    path("api/", include('apps.notifications.urls')),
    
    # DRF-Documentation > OpenAPI > Spectacular
    path('api/schema/', SpectacularAPIView.as_view(), name='schema'),
    path('api/schema/swagger-ui/', SpectacularSwaggerView.as_view(url_name='schema'), name='swagger-ui'),
    path('api/schema/redoc/', SpectacularRedocView.as_view(url_name='schema'), name='redoc'),
    
]

urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)

# Only where the host needs them (see "Hosting switches" in settings.py). Both
# come before the shell routes below, which would otherwise take /healthz for a
# writer called "healthz".
if settings.LEAN_HOSTING:
    urlpatterns += [path('healthz', healthz, name='healthz')]
if settings.MEDIA_S3_BUCKET:
    urlpatterns += [re_path(r'^media/(?P<path>.+)$', media_redirect, name='media-redirect')]

# The application shell. Nginx sends every path that is not a file here, so
# these come after everything else — the API, the admin, the sitemap and, in
# development, media all keep winning. Two pages get a head of their own;
# every other path gets the shell unchanged and the router decides. The last
# line is the one that matters most: without it, any page whose address has
# more than one segment — /activate/<uid>/<token>, /reset-password/…,
# /confirm-email/…, /write/<slug> — was a Django 404, and nobody could
# activate an account from the mail we had just sent them.
urlpatterns += [
    re_path(r'^$', home_shell, name='home-shell'),
    re_path(r'^story/(?P<slug>[^/]+)/?$', story_shell, name='story-shell'),
    re_path(r'^(?P<username>[^/]+)/?$', writer_shell, name='writer-shell'),
    re_path(r'^(?!api/|auth/|admin/|media/|static/).*$', app_shell, name='app-shell'),
]

# Silk-Profiling & Inspection — development only, matching INSTALLED_APPS.
if settings.DEBUG:
    urlpatterns += [path('silk/', include('silk.urls', namespace='silk'))]
