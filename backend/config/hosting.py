"""Two small endpoints that only exist because of where the site is hosted.

Neither is reachable on the VPS: Nginx answers /media/ itself there, and
`healthz` is routed only when the matching setting is on (see urls.py).
"""

from django.conf import settings
from django.http import Http404, HttpResponse, HttpResponseRedirect
from django.utils.cache import patch_cache_control
from django.utils.encoding import filepath_to_uri
from django.views.decorators.http import require_GET


@require_GET
def healthz(request):
    """A heartbeat that does not touch the database.

    The uptime monitor pings this every five minutes, which also keeps the
    free web service from going to sleep. It must not query the database:
    the free database sleeps after five minutes idle and bills compute hours
    only while awake, and a ping every five minutes would keep it awake all
    month and use the whole allowance.
    """
    response = HttpResponse("ok", content_type="text/plain")
    patch_cache_control(response, no_store=True)
    return response


@require_GET
def media_redirect(request, path):
    """Send /media/<path> to the same file in the public bucket.

    Redirect, not proxy: streaming every picture through the web process
    would spend the little CPU and memory a free instance has. The bucket
    base is fixed in settings, so the address a visitor controls can only
    ever pick a file inside it; `..` segments are refused so it cannot climb
    out into a neighbouring bucket on the same host.
    """
    if any(part in ("", "..") for part in path.split("/")):
        raise Http404
    base = settings.MEDIA_PUBLIC_BASE_URL.rstrip("/")
    response = HttpResponseRedirect(f"{base}/{filepath_to_uri(path)}")
    # A redirect is cached only if it says so. A day: uploads never change
    # in place (a new upload gets a new name), and a day bounds how long a
    # moved bucket would keep being asked for the old address.
    patch_cache_control(response, public=True, max_age=86400)
    return response
