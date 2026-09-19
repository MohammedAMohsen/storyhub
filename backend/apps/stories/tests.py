import os
import tempfile
from urllib.parse import quote

from django.core.cache import cache
from django.test import TestCase, override_settings
from django.contrib.auth import get_user_model
from rest_framework.test import APIClient
from rest_framework import status
from .models import Story

User = get_user_model()


class AnonymousStoryAccessTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.author = User.objects.create_user(
            username="author1",
            email="author1@example.com",
            password="StrongPass123",
        )
        self.story = Story.objects.create(
            author=self.author,
            title="A sufficiently long test story title",
            content="This is test content that is definitely more than twenty characters long.",
            status=Story.StatusChoices.PUBLISHED,
        )

    def test_anonymous_user_can_list_stories(self):
        response = self.client.get("/api/stories/")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        story_data = response.data["results"][0]
        self.assertFalse(story_data["is_liked"])
        self.assertFalse(story_data["is_saved"])
        self.assertFalse(story_data["is_following"])

    def test_anonymous_user_can_retrieve_single_story(self):
        response = self.client.get(f"/api/stories/{self.story.slug}/")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertFalse(response.data["is_liked"])

    def test_anonymous_user_can_list_liked_stories(self):
        response = self.client.get("/api/stories/liked/")
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

class StoryHtmlSanitisationTests(TestCase):
    """The body is untrusted markup; these are the shapes an attacker sends."""

    def setUp(self):
        self.client = APIClient()
        self.author = User.objects.create_user(
            username="writer1",
            email="writer1@example.com",
            password="StrongPass123",
        )
        self.client.force_authenticate(self.author)

    def post(self, content):
        return self.client.post(
            "/api/stories/",
            {"title": "A sufficiently long sanitisation title", "content": content},
            format="json",
        )

    def test_script_tag_and_its_content_are_removed(self):
        response = self.post("<p>safe</p><script>alert(1)</script>")
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        body = Story.objects.get(slug=response.data["slug"]).content
        self.assertNotIn("script", body)
        self.assertNotIn("alert(1)", body)

    def test_event_handler_attribute_is_removed(self):
        response = self.post('<p><img src="x" onerror="alert(1)"></p>')
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertNotIn("onerror", Story.objects.get(slug=response.data["slug"]).content)

    def test_javascript_url_is_removed(self):
        response = self.post('<p><a href="javascript:alert(1)">click</a></p>')
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertNotIn("javascript:", Story.objects.get(slug=response.data["slug"]).content)

    def test_editor_markup_survives_intact(self):
        response = self.post(
            '<h2>Title</h2><p><strong>bold</strong> and <em>italic</em></p>'
            '<ul><li>one</li></ul><a href="https://example.com">link</a>'
        )
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        body = Story.objects.get(slug=response.data["slug"]).content
        for fragment in ("<h2>", "<strong>", "<em>", "<ul>", "<li>", 'href="https://example.com"'):
            self.assertIn(fragment, body)

    def test_new_tab_links_always_carry_rel_noopener(self):
        response = self.post('<p><a href="https://example.com" target="_blank">x</a></p>')
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertIn('rel="noopener noreferrer"', Story.objects.get(slug=response.data["slug"]).content)

    def test_empty_markup_is_rejected(self):
        self.assertEqual(self.post("<p></p>").status_code, status.HTTP_400_BAD_REQUEST)

    def test_own_absolute_media_urls_are_stored_relative(self):
        response = self.post('<p><img src="http://testserver/media/story/body/a.png"></p>')
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        body = Story.objects.get(slug=response.data["slug"]).content
        self.assertIn('src="/media/story/body/a.png"', body)


class StorySlugTests(TestCase):
    """The slug is the story's public address; an unreachable one is a lost story."""

    def setUp(self):
        self.author = User.objects.create_user(
            username="slugwriter", email="slugwriter@example.com", password="StrongPass123"
        )

    def test_arabic_title_produces_a_usable_slug(self):
        story = Story.objects.create(
            author=self.author, title="حارس المنارة في المساء", content="<p>نص</p>"
        )
        self.assertTrue(story.slug)
        self.assertIn("المنارة", story.slug)

    def test_duplicate_titles_get_distinct_slugs(self):
        first = Story.objects.create(author=self.author, title="One title", content="<p>a</p>")
        second = Story.objects.create(author=self.author, title="One title", content="<p>b</p>")
        self.assertNotEqual(first.slug, second.slug)

    def test_a_title_with_no_slugifiable_characters_still_gets_one(self):
        story = Story.objects.create(author=self.author, title="!!!  ???", content="<p>a</p>")
        self.assertTrue(story.slug)

    def test_retitling_does_not_move_the_story(self):
        story = Story.objects.create(author=self.author, title="Original", content="<p>a</p>")
        original = story.slug
        story.title = "Something else entirely"
        story.save()
        self.assertEqual(story.slug, original)


class StoryTagLimitTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.author = User.objects.create_user(
            username="tagwriter", email="tagwriter@example.com", password="StrongPass123"
        )
        self.client.force_authenticate(self.author)

    def test_a_flood_of_tags_is_rejected(self):
        response = self.client.post(
            "/api/stories/",
            {
                "title": "A story with far too many tags",
                "content": "<p>body</p>",
                "tags": [f"tag{index}" for index in range(30)],
            },
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)


class OrphanedStoryImageSweepTests(TestCase):
    """The daily sweep must take exactly the files nobody refers to."""

    def setUp(self):
        from django.core.files.uploadedfile import SimpleUploadedFile
        from django.utils import timezone
        from datetime import timedelta
        from .models import StoryImage

        self.author = User.objects.create_user(
            username="sweeper", email="sweeper@example.com", password="StrongPass123"
        )
        # A 1×1 PNG, so the ImageField has something real to store.
        png = (
            b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01"
            b"\x08\x06\x00\x00\x00\x1f\x15\xc4\x89\x00\x00\x00\rIDATx\x9cc\xf8\x0f"
            b"\x00\x01\x01\x01\x00\x18\xdd\x8d\xb4\x00\x00\x00\x00IEND\xaeB`\x82"
        )

        def upload(name):
            return StoryImage.objects.create(
                author=self.author, image=SimpleUploadedFile(name, png, content_type="image/png")
            )

        self.used = upload("used.png")
        self.orphan = upload("orphan.png")
        self.fresh = upload("fresh.png")
        # Two of them are a day and a half old; the third was uploaded just now.
        old = timezone.now() - timedelta(hours=36)
        StoryImage.objects.filter(pk__in=[self.used.pk, self.orphan.pk]).update(created_at=old)

        Story.objects.create(
            author=self.author,
            title="Has a picture",
            content=f'<p>look</p><img src="/media/{self.used.image.name}" alt="">',
        )

    def test_only_old_unreferenced_images_are_removed(self):
        from .models import StoryImage
        from .tasks import delete_orphaned_story_images

        removed = delete_orphaned_story_images()

        self.assertEqual(removed, 1)
        remaining = set(StoryImage.objects.values_list("pk", flat=True))
        self.assertEqual(remaining, {self.used.pk, self.fresh.pk})

    def test_a_draft_counts_as_a_reference(self):
        from .models import StoryImage
        from .tasks import delete_orphaned_story_images

        Story.objects.create(
            author=self.author,
            title="Unfinished",
            status=Story.StatusChoices.DRAFT,
            content=f'<img src="/media/{self.orphan.image.name}" alt="">',
        )
        self.assertEqual(delete_orphaned_story_images(), 0)
        self.assertTrue(StoryImage.objects.filter(pk=self.orphan.pk).exists())

    def test_the_file_goes_with_the_row(self):
        from .tasks import delete_orphaned_story_images

        storage = self.orphan.image.storage
        name = self.orphan.image.name
        self.assertTrue(storage.exists(name))
        # django-cleanup deletes the file when the transaction commits, and a
        # TestCase never commits — so run the queued on-commit work by hand.
        with self.captureOnCommitCallbacks(execute=True):
            delete_orphaned_story_images()
        self.assertFalse(storage.exists(name))


class StoryVisibilityTests(TestCase):
    """Who may read a followers-only story — the rule, and every door it guards."""

    def setUp(self):
        from apps.follows.models import Follow

        def user(name):
            return User.objects.create_user(
                username=name, email=f"{name}@example.com", password="StrongPass123"
            )

        self.author = user("author")
        self.follower = user("follower")
        self.stranger = user("stranger")
        Follow.objects.create(follower=self.follower, following=self.author)

        self.public = Story.objects.create(
            author=self.author, title="For everyone", content="<p>a</p>",
            status=Story.StatusChoices.PUBLISHED,
        )
        self.gated = Story.objects.create(
            author=self.author, title="For my followers", content="<p>b</p>",
            status=Story.StatusChoices.PUBLISHED,
            visibility=Story.VisibilityChoices.FOLLOWERS,
        )
        self.draft = Story.objects.create(
            author=self.author, title="Not yet", content="<p>c</p>",
            visibility=Story.VisibilityChoices.FOLLOWERS,
        )

    def visible(self, user):
        return set(Story.objects.visible_to(user).values_list("slug", flat=True))

    # ── the rule ─────────────────────────────────────────────────────────

    def test_a_visitor_sees_only_public_stories(self):
        from django.contrib.auth.models import AnonymousUser
        self.assertEqual(self.visible(AnonymousUser()), {self.public.slug})

    def test_a_stranger_sees_only_public_stories(self):
        self.assertEqual(self.visible(self.stranger), {self.public.slug})

    def test_a_follower_sees_the_followers_only_story(self):
        self.assertEqual(self.visible(self.follower), {self.public.slug, self.gated.slug})

    def test_the_author_sees_their_own_but_not_drafts_in_feeds(self):
        self.assertEqual(self.visible(self.author), {self.public.slug, self.gated.slug})
        with_drafts = Story.objects.visible_to(self.author, with_own_unpublished=True)
        self.assertIn(self.draft, with_drafts)

    def test_unfollowing_closes_the_door(self):
        from apps.follows.models import Follow
        Follow.objects.filter(follower=self.follower, following=self.author).delete()
        self.assertEqual(self.visible(self.follower), {self.public.slug})

    def test_a_public_story_by_a_followed_author_is_listed_once(self):
        # OR-ing a join would duplicate the row; Exists must not.
        self.assertEqual(Story.objects.visible_to(self.follower).filter(pk=self.public.pk).count(), 1)
        self.assertEqual(Story.objects.visible_to(self.follower).count(), 2)

    # ── the doors ────────────────────────────────────────────────────────

    def test_the_feed_hides_it_from_strangers_and_shows_it_to_followers(self):
        client = APIClient()
        client.force_authenticate(self.stranger)
        slugs = {s["slug"] for s in client.get("/api/stories/").data["results"]}
        self.assertNotIn(self.gated.slug, slugs)

        client.force_authenticate(self.follower)
        slugs = {s["slug"] for s in client.get("/api/stories/").data["results"]}
        self.assertIn(self.gated.slug, slugs)

    def test_the_writers_page_keeps_the_same_rule(self):
        client = APIClient()
        client.force_authenticate(self.stranger)
        slugs = {s["slug"] for s in client.get("/api/stories/author/author/").data["results"]}
        self.assertEqual(slugs, {self.public.slug})

    def test_a_direct_link_answers_403_with_an_invitation(self):
        client = APIClient()
        response = client.get(f"/api/stories/{self.gated.slug}/")
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(response.data["detail"], "followers_only")
        self.assertEqual(response.data["author"]["username"], "author")
        # The invitation names the writer, never the story.
        self.assertNotIn("title", response.data)

    def test_a_direct_link_opens_for_a_follower_and_the_author(self):
        client = APIClient()
        for reader in (self.follower, self.author):
            client.force_authenticate(reader)
            self.assertEqual(client.get(f"/api/stories/{self.gated.slug}/").status_code, 200)

    def test_a_draft_stays_a_plain_404_for_everyone_else(self):
        client = APIClient()
        client.force_authenticate(self.follower)
        self.assertEqual(client.get(f"/api/stories/{self.draft.slug}/").status_code, 404)

    def test_strangers_cannot_like_save_or_comment(self):
        client = APIClient()
        client.force_authenticate(self.stranger)
        like = client.post("/api/like/", {"type": "story", "object_id": self.gated.slug}, format="json")
        save = client.post("/api/bookmarks/", {"story_slug": self.gated.slug}, format="json")
        comment = client.post(
            f"/api/comments/?story={self.gated.slug}", {"content": "hi"}, format="json"
        )
        self.assertEqual((like.status_code, save.status_code, comment.status_code), (404, 404, 404))
        thread = client.get(f"/api/comments/?story={self.gated.slug}")
        self.assertEqual(thread.data["results"], [])

    def test_followers_can_like_save_and_comment(self):
        client = APIClient()
        client.force_authenticate(self.follower)
        like = client.post("/api/like/", {"type": "story", "object_id": self.gated.slug}, format="json")
        save = client.post("/api/bookmarks/", {"story_slug": self.gated.slug}, format="json")
        comment = client.post(
            f"/api/comments/?story={self.gated.slug}", {"content": "hi"}, format="json"
        )
        self.assertEqual((like.status_code, save.status_code, comment.status_code), (200, 200, 201))

    def test_the_author_can_change_the_audience_after_publishing(self):
        client = APIClient()
        client.force_authenticate(self.author)
        response = client.patch(
            f"/api/stories/{self.gated.slug}/", {"visibility": "Public"}, format="json"
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(self.visible(self.stranger), {self.public.slug, self.gated.slug})


class StoryPublishedNotificationTests(TestCase):
    """Followers hear about a story once: when it is first published."""

    def setUp(self):
        from apps.follows.models import Follow

        self.author = User.objects.create_user(
            username="writer", email="writer@example.com", password="StrongPass123"
        )
        self.fans = [
            User.objects.create_user(username=f"fan{i}", email=f"fan{i}@example.com", password="StrongPass123")
            for i in range(3)
        ]
        for fan in self.fans:
            Follow.objects.create(follower=fan, following=self.author)

    def published_notices(self):
        from apps.notifications.models import Notification
        return Notification.objects.filter(verb=Notification.VerbChoices.STORY_PUBLISHED)

    def test_publishing_notifies_every_follower_once(self):
        with self.captureOnCommitCallbacks(execute=True):
            story = Story.objects.create(
                author=self.author, title="Out now", content="<p>x</p>",
                status=Story.StatusChoices.PUBLISHED,
            )
        notices = self.published_notices()
        self.assertEqual(notices.count(), 3)
        self.assertEqual({n.recipient for n in notices}, set(self.fans))
        self.assertEqual(notices.first().target, story)
        self.assertIsNotNone(story.published_at)

    def test_a_draft_notifies_nobody_until_it_is_published(self):
        with self.captureOnCommitCallbacks(execute=True):
            story = Story.objects.create(author=self.author, title="Soon", content="<p>x</p>")
        self.assertEqual(self.published_notices().count(), 0)

        with self.captureOnCommitCallbacks(execute=True):
            story.status = Story.StatusChoices.PUBLISHED
            story.save()
        self.assertEqual(self.published_notices().count(), 3)

    def test_later_edits_and_republishing_stay_quiet(self):
        with self.captureOnCommitCallbacks(execute=True):
            story = Story.objects.create(
                author=self.author, title="Out now", content="<p>x</p>",
                status=Story.StatusChoices.PUBLISHED,
            )
            story.title = "Out now (edited)"
            story.save()
            story.status = Story.StatusChoices.ARCHIVED
            story.save()
            story.status = Story.StatusChoices.PUBLISHED
            story.save()
        self.assertEqual(self.published_notices().count(), 3)

    def test_the_notification_reads_as_a_story_link(self):
        with self.captureOnCommitCallbacks(execute=True):
            story = Story.objects.create(
                author=self.author, title="Out now", content="<p>x</p>",
                status=Story.StatusChoices.PUBLISHED,
            )
        client = APIClient()
        client.force_authenticate(self.fans[0])
        response = client.get("/api/notifications/")
        notice = response.data["results"][0]
        self.assertEqual(notice["verb"], "story_published")
        self.assertEqual(notice["target"], {"type": "story", "slug": story.slug, "title": "Out now"})
        self.assertEqual(notice["actor"]["username"], "writer")


class SitemapTests(TestCase):
    """The sitemap lists what an anonymous reader may open, and nothing else."""

    def setUp(self):
        self.author = User.objects.create_user(
            username="mapped", email="mapped@example.com", password="StrongPass123"
        )
        self.silent = User.objects.create_user(
            username="silent", email="silent@example.com", password="StrongPass123"
        )
        self.public = Story.objects.create(
            author=self.author, title="قصة عربية عامة للفهرسة", content="<p>public body here</p>",
            status=Story.StatusChoices.PUBLISHED,
        )
        self.draft = Story.objects.create(
            author=self.author, title="A draft nobody should see", content="<p>draft body here</p>",
        )
        self.followers_only = Story.objects.create(
            author=self.silent, title="Followers only story title", content="<p>private body</p>",
            status=Story.StatusChoices.PUBLISHED, visibility=Story.VisibilityChoices.FOLLOWERS,
        )

    def test_lists_public_stories_and_their_writers_only(self):
        # The view is cached for an hour; another test may have filled it.
        cache.clear()
        response = self.client.get("/sitemap.xml")
        self.assertEqual(response.status_code, 200)
        body = response.content.decode()
        self.assertIn("https://testserver/story/" + quote(self.public.slug), body)
        self.assertIn("https://testserver/mapped", body)
        self.assertIn("https://testserver/privacy", body)
        self.assertNotIn(self.draft.slug, body)
        self.assertNotIn(self.followers_only.slug, body)
        # A writer with no public story has an empty page: not listed.
        self.assertNotIn("https://testserver/silent", body)


SHELL = """<!doctype html><html lang="en"><head>
    <meta charset="UTF-8" />
    <title>StoryHub — Write something that lasts</title>
    <meta name="description" content="front door" />
    <link rel="canonical" href="https://storyhubapp.com/" />
    <meta property="og:title" content="StoryHub" />
    <meta property="og:image" content="https://storyhubapp.com/og-image.jpg" />
    <meta name="twitter:card" content="summary_large_image" />
    <script>/* theme */</script>
  </head><body><div id="root"></div></body></html>"""


class ShellTests(TestCase):
    """index.html goes out with the head rewritten for what the URL names."""

    @classmethod
    def setUpClass(cls):
        super().setUpClass()
        cls.tmp = tempfile.NamedTemporaryFile("w", suffix=".html", delete=False)
        cls.tmp.write(SHELL)
        cls.tmp.close()
        cls.settings = override_settings(SPA_INDEX=cls.tmp.name)
        cls.settings.enable()

    @classmethod
    def tearDownClass(cls):
        cls.settings.disable()
        os.unlink(cls.tmp.name)
        super().tearDownClass()

    def setUp(self):
        self.author = User.objects.create_user(
            username="shelled", email="shelled@example.com", password="StrongPass123",
            first_name="Adam", last_name="Mansour",
        )
        self.author.profile.bio = "Thirty years in a classroom."
        self.author.profile.save()
        self.story = Story.objects.create(
            author=self.author, title="The one that went public",
            content="<p>First paragraph of the <b>body</b>.</p><p>Second one.</p>",
            status=Story.StatusChoices.PUBLISHED,
        )
        self.draft = Story.objects.create(
            author=self.author, title="Secret working title", content="<p>not yet</p>",
        )

    def test_public_story_gets_its_own_head(self):
        body = self.client.get(f"/story/{self.story.slug}").content.decode()
        self.assertEqual(body.count("<title>"), 1)
        self.assertIn("<title>The one that went public · StoryHub</title>", body)
        self.assertIn('content="First paragraph of the body. Second one."', body)
        self.assertIn('property="og:type" content="article"', body)
        self.assertIn('property="og:image" content="http://testserver/og-image.jpg"', body)
        self.assertIn(f'rel="canonical" href="http://testserver/story/{self.story.slug}"', body)
        self.assertIn('"@type": "Article"', body)
        self.assertIn('"name": "Adam Mansour"', body)
        self.assertNotIn("front door", body)
        self.assertIn('<div id="root"></div>', body)

    def test_draft_gets_the_plain_shell_and_noindex(self):
        body = self.client.get(f"/story/{self.draft.slug}").content.decode()
        self.assertNotIn("Secret working title", body)
        self.assertIn('name="robots" content="noindex"', body)
        self.assertIn('<div id="root"></div>', body)

    def test_writer_page_and_application_routes(self):
        body = self.client.get("/shelled").content.decode()
        self.assertIn("<title>Adam Mansour (@shelled) · StoryHub</title>", body)
        self.assertIn('property="og:type" content="profile"', body)
        self.assertIn("Thirty years in a classroom.", body)
        # An application route is not a user: the shell, unchanged, no noindex.
        body = self.client.get("/stories").content.decode()
        self.assertIn("<title>StoryHub — Write something that lasts</title>", body)
        self.assertIn("front door", body)
        self.assertNotIn("noindex", body)
        self.assertEqual(self.client.get("/story/does-not-exist").status_code, 200)

    def test_deeper_application_routes_get_the_shell_too(self):
        # The links in our own mail: more than one segment, and they must
        # never be a Django 404.
        for path in ("/activate/MTY/abc-def", "/reset-password/MTY/abc", "/confirm-email/MTY/abc", "/write/some-slug"):
            with self.subTest(path=path):
                response = self.client.get(path)
                self.assertEqual(response.status_code, 200)
                self.assertIn('<div id="root"></div>', response.content.decode())
        # But not the API: an unknown endpoint stays a real 404.
        self.assertEqual(self.client.get("/api/does-not-exist/").status_code, 404)
        # The front door must never 404 if Nginx hands it over.
        self.assertIn("front door", self.client.get("/").content.decode())


class NoIndexHeaderTests(TestCase):
    def test_api_is_fetchable_but_marked_noindex(self):
        response = self.client.get("/api/stories/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response["X-Robots-Tag"], "noindex, nofollow")

    def test_pages_are_not_marked(self):
        # (The sitemap is not the control here: Django's own view marks it.)
        self.assertNotIn("X-Robots-Tag", self.client.get("/some-writer"))


class UntitledStoryTests(TestCase):
    """A story may have no title; its slug then comes from its first words."""

    def setUp(self):
        self.author = User.objects.create_user(
            username="untitled", email="untitled@example.com", password="StrongPass123"
        )
        self.client = APIClient()
        self.client.force_authenticate(self.author)

    def test_api_accepts_a_story_without_a_title(self):
        response = self.client.post(
            "/api/stories/",
            {"title": "", "content": "<p>Somewhere in the last few years the places we used to read each other changed.</p>", "status": "Published"},
            format="json",
        )
        self.assertEqual(response.status_code, 201, response.content)
        self.assertEqual(response.json()["title"], "")
        self.assertEqual(response.json()["slug"], "somewhere-in-the-last-few-years")

    def test_arabic_opening_words_make_the_slug(self):
        story = Story.objects.create(
            author=self.author, title="", content="<p>أتساءل عن شكل الحياة حين يشعر الإنسان أنه في المكان المناسب.</p>"
        )
        self.assertEqual(story.slug, "أتساءل-عن-شكل-الحياة-حين-يشعر")

    def test_title_omitted_entirely_is_also_fine(self):
        response = self.client.post(
            "/api/stories/", {"content": "<p>Just a note, twenty characters and more.</p>"}, format="json"
        )
        self.assertEqual(response.status_code, 201, response.content)
