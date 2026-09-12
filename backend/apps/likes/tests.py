from django.contrib.auth import get_user_model
from django.test import TestCase
from rest_framework import status
from rest_framework.test import APIClient

from apps.stories.models import Story
from .models import Like

User = get_user_model()


class LikeToggleTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.author = User.objects.create_user(
            username="liker", email="liker@example.com", password="StrongPass123"
        )
        self.story = Story.objects.create(
            author=self.author,
            title="A story worth liking twice",
            content="<p>body</p>",
            status=Story.StatusChoices.PUBLISHED,
        )
        self.draft = Story.objects.create(
            author=self.author, title="An unpublished draft", content="<p>body</p>"
        )
        self.client.force_authenticate(self.author)

    def payload(self, story):
        return {"type": "story", "object_id": story.slug}

    def test_liking_twice_toggles_rather_than_failing(self):
        first = self.client.post("/api/like/", self.payload(self.story), format="json")
        second = self.client.post("/api/like/", self.payload(self.story), format="json")
        self.assertEqual(first.status_code, status.HTTP_200_OK)
        self.assertEqual(second.status_code, status.HTTP_200_OK)
        self.assertTrue(first.data["liked"])
        self.assertFalse(second.data["liked"])
        self.assertEqual(Like.objects.count(), 0)

    def test_a_stranger_cannot_like_someone_elses_draft(self):
        stranger = User.objects.create_user(
            username="stranger", email="stranger@example.com", password="StrongPass123"
        )
        self.client.force_authenticate(stranger)
        response = self.client.post("/api/like/", self.payload(self.draft), format="json")
        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)

    def test_an_author_can_still_like_their_own_draft(self):
        response = self.client.post("/api/like/", self.payload(self.draft), format="json")
        self.assertEqual(response.status_code, status.HTTP_200_OK)

    def test_a_malformed_comment_id_is_a_bad_request_not_a_server_error(self):
        """Django raises while *preparing* the query, before any SQL runs.

        Neither ValidationError (from UUIDField) nor ValueError is an exception
        DRF renders, so an id like "not-a-uuid" used to come back as a 500.
        """
        response = self.client.post(
            "/api/like/", {"type": "comment", "object_id": "not-a-uuid"}, format="json"
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_an_unknown_but_well_formed_comment_id_is_still_a_404(self):
        response = self.client.post(
            "/api/like/",
            {"type": "comment", "object_id": "00000000-0000-0000-0000-000000000000"},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)
