"""The application shell, with the right <head> for the page being asked for.

The front end is one `index.html` and everything in it is drawn by
JavaScript — which the things that unfurl a shared link (WhatsApp, X,
Facebook, Telegram, LinkedIn) do not run. To them, every story on the site
was the same page with the same title and no picture. Search engines do run
it, but later and from a queue, and they index the static shell first.

So Nginx hands the story and writer pages to Django, and Django serves the
same built `index.html` with its head swapped: this story's title, an excerpt
for the description, the cover as the image, a canonical URL and an Article
record. The body is untouched and the application takes over exactly as
before; a reader sees no difference. Anything not public gets the plain
shell and a `noindex`, so a crawler can never learn a private title from the
head of a page it is not allowed to read.

The shell is read from disk once per build (keyed on the file's mtime) with
the static metadata already cut out, so a request costs one query and some
string concatenation.
"""

import json
import os
import re
from html import escape
from urllib.parse import quote

from django.conf import settings
from django.contrib.auth import get_user_model
from django.http import HttpResponse, HttpResponseNotFound
from django.utils.html import strip_tags
from django.utils.text import Truncator
from django.views.decorators.cache import cache_control
from django.views.decorators.http import require_GET

from apps.stories.models import Story

User = get_user_model()

SITE_NAME = "StoryHub"
DESCRIPTION_LENGTH = 160

# The tags index.html carries for the front door. They are removed before the
# page-specific ones go in, so a crawler never sees two titles.
STATIC_META = re.compile(
    r"\s*<(?:title>.*?</title>"
    r"|meta\s+(?:name|property)=\"(?:description|og:[^\"]*|twitter:[^\"]*)\"[^>]*>"
    r"|link\s+rel=\"canonical\"[^>]*>)",
    re.S,
)

_shell_cache = {"mtime": None, "raw": None, "head": None, "tail": None}


def _shell():
    """The built index.html split at </head>, static metadata removed."""
    path = settings.SPA_INDEX
    try:
        mtime = os.stat(path).st_mtime
    except FileNotFoundError:
        return None
    if _shell_cache["mtime"] != mtime:
        with open(path, encoding="utf-8") as f:
            html = f.read()
        head, sep, tail = html.partition("</head>")
        if not sep:
            return None
        _shell_cache.update(
            mtime=mtime, raw=html, head=STATIC_META.sub("", head), tail=sep + tail
        )
    return _shell_cache["raw"], _shell_cache["head"], _shell_cache["tail"]


def _render(request, tags):
    parts = _shell()
    if parts is None:
        return HttpResponseNotFound("The front end has not been built.")
    raw, head, tail = parts
    if tags is None:
        return HttpResponse(raw)
    return HttpResponse(head + "\n    " + "\n    ".join(tags) + "\n  " + tail)


def _meta(**pairs):
    """<meta> tags from keyword pairs; `og_title` becomes property="og:title"."""
    tags = []
    for key, value in pairs.items():
        if not value:
            continue
        attr = "property" if key.startswith(("og_", "article_")) else "name"
        name = key.replace("_", ":", 1) if attr == "property" else key
        tags.append(f'<meta {attr}="{name}" content="{escape(str(value))}" />')
    return tags


BLOCK_END = re.compile(r"</(?:p|h[1-6]|li|blockquote|div|pre)>|<br\s*/?>", re.I)


def _excerpt(html):
    # A space where each block ended, or two paragraphs run into one word.
    text = " ".join(strip_tags(BLOCK_END.sub(" ", html)).split())
    return Truncator(text).chars(DESCRIPTION_LENGTH, truncate="…")


def _plain(request, *, noindex):
    """The shell as shipped — front-door metadata and all — and the
    application decides what to show. With `noindex` the front-door tags go
    too: a page that must not be indexed should not unfurl as the home page."""
    if not noindex:
        return _render(request, None)
    return _render(request, ["<title>StoryHub</title>", '<meta name="robots" content="noindex" />'])


@require_GET
@cache_control(no_cache=True)
def home_shell(request):
    """The front door. Nginx serves it from disk itself; this is the answer
    if `/` ever reaches Django — it must never be a 404."""
    return _plain(request, noindex=False)


@require_GET
@cache_control(no_cache=True)
def app_shell(request):
    """Any other page of the application — the activation and reset links
    from our own mail, the editor, settings. The shell as shipped; the
    router reads the address."""
    return _plain(request, noindex=False)


@require_GET
@cache_control(no_cache=True)
def story_shell(request, slug):
    story = (
        Story.objects.visible_to(None)
        .select_related("author")
        .filter(slug=slug)
        .first()
    )
    if story is None:
        # Not there, a draft, or followers-only — the same answer for all
        # three, so the head gives nothing away.
        return _plain(request, noindex=True)

    url = request.build_absolute_uri(f"/story/{quote(story.slug)}")
    description = _excerpt(story.content)
    author = story.author.get_full_name() or story.author.username
    # Untitled: the writer's name stands in the title's place, and the
    # excerpt says the rest.
    headline = story.title or author
    title = f"{headline} · {SITE_NAME}"
    author_url = request.build_absolute_uri(f"/{quote(story.author.username)}")
    image = request.build_absolute_uri(story.cover.url if story.cover else "/og-image.jpg")

    article = {
        "@context": "https://schema.org",
        "@type": "Article",
        "headline": headline,
        "description": description,
        "image": [image],
        "datePublished": (story.published_at or story.created_at).isoformat(),
        "dateModified": story.updated_at.isoformat(),
        "author": {"@type": "Person", "name": author, "url": author_url},
        "publisher": {
            "@type": "Organization",
            "name": SITE_NAME,
            "logo": {"@type": "ImageObject", "url": request.build_absolute_uri("/icon-512.png")},
        },
        "mainEntityOfPage": url,
        "inLanguage": "ar" if re.search(r"[؀-ۿ]", story.title or description) else "en",
    }

    tags = [
        f"<title>{escape(title)}</title>",
        f'<link rel="canonical" href="{escape(url)}" />',
        *_meta(
            description=description,
            og_type="article",
            og_site_name=SITE_NAME,
            og_url=url,
            og_title=headline,
            og_description=description,
            og_image=image,
            article_published_time=article["datePublished"],
            article_modified_time=article["dateModified"],
            article_author=author_url,
        ),
        *_meta(
            **{
                "twitter:card": "summary_large_image",
                "twitter:title": headline,
                "twitter:description": description,
                "twitter:image": image,
            }
        ),
        '<script type="application/ld+json">'
        + json.dumps(article, ensure_ascii=False).replace("</", "<\\/")
        + "</script>",
    ]
    return _render(request, tags)


@require_GET
@cache_control(no_cache=True)
def writer_shell(request, username):
    """A writer's page — or, for any other single-segment path, the plain shell.

    This route is the last one in the URLconf, so `/stories`, `/login` and
    every other application page pass through here too; none of them is a
    user, and they get the shell unchanged.
    """
    user = (
        User.objects.filter(username__iexact=username, is_active=True)
        .select_related("profile")
        .first()
    )
    if user is None:
        return _plain(request, noindex=False)
    profile = getattr(user, "profile", None)
    bio = profile.bio if profile else ""
    avatar = profile.avatar.url if profile else "/og-image.jpg"

    url = request.build_absolute_uri(f"/{quote(user.username)}")
    name = user.get_full_name() or user.username
    title = f"{name} (@{user.username}) · {SITE_NAME}"
    description = _excerpt(bio) if bio else f"Stories by {name} on {SITE_NAME}."
    image = request.build_absolute_uri(avatar)

    tags = [
        f"<title>{escape(title)}</title>",
        f'<link rel="canonical" href="{escape(url)}" />',
        *_meta(
            description=description,
            og_type="profile",
            og_site_name=SITE_NAME,
            og_url=url,
            og_title=title,
            og_description=description,
            og_image=image,
        ),
        *_meta(
            **{
                "twitter:card": "summary",
                "twitter:title": title,
                "twitter:description": description,
                "twitter:image": image,
            }
        ),
    ]
    return _render(request, tags)
