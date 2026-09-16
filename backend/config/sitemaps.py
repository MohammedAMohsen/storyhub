"""What search engines are told the site contains.

Every URL a visitor can open without an account, and nothing else: the
public pages, every public published story, every writer who has one, and
the category feeds. Drafts, followers-only stories and empty profiles are
left out on purpose — a sitemap is a promise that a URL is worth a crawl,
and Google quietly trusts a sitemap less each time the promise is broken.

Locations are paths; Django prefixes the host from the request (`Host` is
passed through by Nginx) and the protocol set here. There is no Sites app,
and none is needed for one domain.
"""

from urllib.parse import quote

from django.contrib.auth import get_user_model
from django.contrib.sitemaps import Sitemap
from django.db.models import Max

from apps.stories.models import Category, Story

User = get_user_model()


class PublicSitemap(Sitemap):
    protocol = "https"


class StaticSitemap(PublicSitemap):
    changefreq = "weekly"

    def items(self):
        return ["/", "/stories", "/explore", "/help", "/privacy"]

    def location(self, path):
        return path

    def priority(self, path):
        return 1.0 if path == "/" else 0.6


class StorySitemap(PublicSitemap):
    changefreq = "monthly"
    priority = 0.8

    def items(self):
        # `visible_to(None)` is the anonymous reader's view — the same rule the
        # API applies, so the sitemap can never list a story a crawler would
        # then be refused.
        return Story.objects.visible_to(None).only("slug", "updated_at").order_by("-published_at")

    def location(self, story):
        # Slugs may be Arabic; the protocol wants them percent-encoded.
        return f"/story/{quote(story.slug)}"

    def lastmod(self, story):
        return story.updated_at


class WriterSitemap(PublicSitemap):
    changefreq = "weekly"
    priority = 0.5

    def items(self):
        # Writers with at least one public story. The filter comes before the
        # annotation so the Max runs over those stories only.
        return (
            User.objects.filter(
                is_active=True,
                stories__status=Story.StatusChoices.PUBLISHED,
                stories__visibility=Story.VisibilityChoices.PUBLIC,
            )
            .annotate(last_story=Max("stories__updated_at"))
            .only("username")
            .order_by("username")
        )

    def location(self, user):
        return f"/{quote(user.username)}"

    def lastmod(self, user):
        return user.last_story


class CategorySitemap(PublicSitemap):
    changefreq = "daily"
    priority = 0.4

    def items(self):
        return Category.objects.only("slug").order_by("slug")

    def location(self, category):
        return f"/stories?category={quote(category.slug)}"


SITEMAPS = {
    "static": StaticSitemap,
    "stories": StorySitemap,
    "writers": WriterSitemap,
    "categories": CategorySitemap,
}
