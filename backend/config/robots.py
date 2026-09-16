"""Keep the API out of search results without keeping crawlers out of it.

The first robots.txt disallowed /api/. Google renders a page the way a
browser does, JavaScript included — and the application fetches every story
from /api/, so the fetch was refused, the page drew its "not found" state,
and Google, reading that state's own `noindex`, refused to index a public
story. Crawlers must be allowed to *fetch* the API; what they must not do is
list its JSON as pages. That is what this header says, on every response
under the prefixes below, and robots.txt no longer mentions them.
"""

NOINDEX_PREFIXES = ("/api/", "/auth/", "/admin/")


class NoIndexApiMiddleware:
    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        response = self.get_response(request)
        if request.path.startswith(NOINDEX_PREFIXES):
            response["X-Robots-Tag"] = "noindex, nofollow"
        return response
