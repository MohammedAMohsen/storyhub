from django.contrib.auth import get_user_model
from django.test import TestCase
from rest_framework.test import APIClient

from apps.stories.models import Story

User = get_user_model()


class BookmarkArabicSlugTests(TestCase):
    """A story with an Arabic slug can be saved — the serializer must accept
    unicode slugs, as the model does."""

    def setUp(self):
        self.reader = User.objects.create_user(
            username="reader", email="reader@example.com", password="StrongPass123"
        )
        self.story = Story.objects.create(
            author=self.reader,
            title="مَوطِنٌ آمن — قصة قصيرة",
            content="<p>محتوى تجريبي بالعربية أطول من عشرين حرفًا.</p>",
            status=Story.StatusChoices.PUBLISHED,
        )
        self.client = APIClient()
        self.client.force_authenticate(self.reader)

    def test_arabic_slug_is_accepted(self):
        self.assertRegex(self.story.slug, r"[؀-ۿ]")
        response = self.client.post("/api/bookmarks/", {"story_slug": self.story.slug}, format="json")
        self.assertIn(response.status_code, (200, 201), response.content)
        self.assertTrue(self.reader.bookmarks.filter(story=self.story).exists())
