from django.test import TestCase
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
