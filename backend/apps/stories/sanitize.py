"""Story bodies are HTML.

The rich-text editor sends markup, and markup from a browser is untrusted input
like any other: a request is just a POST, so anyone can send ``<script>`` or an
``onerror=`` handler whatever the editor itself allows. Every reader of that
story would then run it — a stored XSS, the worst kind, because it fires for
everyone and keeps firing.

The rule this module encodes: **sanitise once, on write.** The database only
ever holds markup that is already safe, so no read path — the API, the admin,
an export, a future template — has to remember to escape anything. Cleaning on
read instead would mean every one of those paths is one forgotten call away
from a hole.

Sanitising is an allow-list, never a block-list: we name the handful of tags
and attributes the editor can produce and drop everything else. A block-list is
a bet that you thought of every dangerous construct, and that bet is always
lost eventually.
"""

import html
import re

import nh3

# Exactly what the editor's toolbar can produce, and nothing else.
ALLOWED_TAGS = {
    "p",
    "br",
    "strong",
    "em",
    "s",
    "code",
    "pre",
    "h2",
    "h3",
    "blockquote",
    "ul",
    "ol",
    "li",
    "a",
    "img",
    "hr",
}

ALLOWED_ATTRIBUTES = {
    # `target` is safe here only because `link_rel` below forces
    # rel="noopener noreferrer" onto every link, closing the `window.opener`
    # hole that a bare target="_blank" would otherwise open.
    "a": {"href", "title", "target"},
    "img": {"src", "alt"},
}

# `javascript:` and `data:` in an href are script execution by another name.
ALLOWED_URL_SCHEMES = {"http", "https", "mailto"}

# Tags whose *content* goes too. Stripping only the tag would leave the body of
# a <script> sitting in the page as visible text.
DROP_WITH_CONTENT = {"script", "style", "iframe", "object", "embed", "title"}

# Markup that carries no text but is still content in its own right.
_SELF_CONTAINED = re.compile(r"<(img|hr)\b", re.IGNORECASE)
_TAG = re.compile(r"<[^>]*>")
_WHITESPACE = re.compile(r"\s+")


def clean_story_html(raw: str) -> str:
    """Return `raw` reduced to the safe subset above."""
    if not raw:
        return ""
    return nh3.clean(
        raw,
        tags=ALLOWED_TAGS,
        attributes=ALLOWED_ATTRIBUTES,
        clean_content_tags=DROP_WITH_CONTENT,
        url_schemes=ALLOWED_URL_SCHEMES,
        # A link opened in a new tab can reach back through `window.opener`
        # unless it is told not to. nh3 adds this to every link for us.
        link_rel="noopener noreferrer",
        strip_comments=True,
    )


def html_to_text(html: str) -> str:
    """Plain text, for emptiness checks and for anything that counts words."""
    return _WHITESPACE.sub(" ", _TAG.sub(" ", html or "")).strip()


def is_blank(html: str) -> bool:
    """True when the body would render as nothing at all.

    `<p></p>` is what an empty editor submits: valid HTML, zero content. A body
    made only of images or rules is *not* blank — it renders something.
    """
    if _SELF_CONTAINED.search(html or ""):
        return False
    return not html_to_text(html)


def text_to_html(text: str) -> str:
    """Wrap v1's plain-text bodies in the paragraphs they always implied.

    Used by the migration that carries old stories across, where a blank line
    separated paragraphs and a single newline was a line break.
    """
    blocks = [block.strip() for block in re.split(r"\n\s*\n", text or "") if block.strip()]
    if not blocks:
        return ""
    return "".join(
        "<p>{}</p>".format(
            "<br>".join(html.escape(line, quote=False) for line in block.split("\n"))
        )
        for block in blocks
    )


def localise_media(markup: str, request) -> str:
    """Rewrite our own absolute media URLs back to root-relative paths.

    The upload endpoint hands the editor an absolute URL so the picture appears
    immediately, but an absolute URL must never be what we *store*: the body is
    frozen in the database, and the day the site moves domain every embedded
    image in every story breaks at once. Only this host's own prefix is
    rewritten — an image genuinely hosted elsewhere is left alone.
    """
    from django.conf import settings

    if request is None:
        return markup
    host = request.get_host()
    for scheme in ("http", "https"):
        markup = markup.replace(f'src="{scheme}://{host}{settings.MEDIA_URL}', f'src="{settings.MEDIA_URL}')
    return markup
