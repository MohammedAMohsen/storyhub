"""Two small endpoints that only exist because of where the site is hosted.

Neither is reachable on the VPS: Nginx answers /media/ itself there, and
`healthz` is routed only when the matching setting is on (see urls.py).
"""

from django.core.files.storage import default_storage
from django.http import Http404, HttpResponse, HttpResponseRedirect
from django.utils.cache import patch_cache_control
from django.views.decorators.http import require_safe

# How long a signed bucket address works, and how long the browser may reuse
# the redirect to it: shorter than the link, so a cached redirect is never
# followed to a dead address.
SIGNED_FOR = 3600
REDIRECT_CACHED_FOR = 3000


@require_safe
def healthz(request):
    """A heartbeat that does not touch the database.

    The uptime monitor pings this every five minutes (some monitors use HEAD,
    hence require_safe: GET and HEAD), which also keeps the free web service
    from going to sleep. It must not query the database:
    the free database sleeps after five minutes idle and bills compute hours
    only while awake, and a ping every five minutes would keep it awake all
    month and use the whole allowance.
    """
    response = HttpResponse("ok", content_type="text/plain")
    patch_cache_control(response, no_store=True)
    return response


@require_safe
def media_redirect(request, path):
    """Send /media/<path> to the same file in the private bucket, signed.

    Redirect, not proxy: streaming every picture through the web process
    would spend the little CPU and memory a free instance has. The address is
    signed for an hour, so a picture is readable only through this site's own
    /media/ address. The storage is fixed in settings, so what a visitor
    controls can only ever pick a file inside the bucket; `..` segments are
    refused as well.
    """
    if any(part in ("", "..") for part in path.split("/")):
        raise Http404
    response = HttpResponseRedirect(default_storage.signed_url(path, expire=SIGNED_FOR))
    # A redirect is cached only if it says so, and then the picture behind it
    # is cached too — one download per visitor per picture per ~50 minutes.
    patch_cache_control(response, public=True, max_age=REDIRECT_CACHED_FOR)
    return response
