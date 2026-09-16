from django.contrib import admin
from django.contrib.sitemaps.views import sitemap
from django.views.decorators.cache import cache_page
from django.urls import path, re_path, include
from django.conf import settings
from django.conf.urls.static import static
from rest_framework.routers import DefaultRouter
from apps.accounts.views import CustomUserViewSet, ThrottledTokenObtainPairView
from config.sitemaps import SITEMAPS
from config.shell import home_shell, story_shell, writer_shell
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

# The application shell for the pages whose head depends on what is in the
# database. Nginx sends every path that is not a file here; these two come
# after everything else so the API, the admin and the sitemap keep winning.
urlpatterns += [
    re_path(r'^$', home_shell, name='home-shell'),
    re_path(r'^story/(?P<slug>[^/]+)/?$', story_shell, name='story-shell'),
    re_path(r'^(?P<username>[^/]+)/?$', writer_shell, name='writer-shell'),
]

urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)

# Silk-Profiling & Inspection — development only, matching INSTALLED_APPS.
if settings.DEBUG:
    urlpatterns += [path('silk/', include('silk.urls', namespace='silk'))]
