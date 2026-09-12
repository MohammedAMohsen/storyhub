from django.contrib.auth import get_user_model
from django.test import TestCase
from rest_framework import status
from rest_framework.test import APIClient

from .models import Follow

User = get_user_model()


class FollowListShapeTests(TestCase):
    """Both lists come from one serializer, so both must answer the same shape."""

    def setUp(self):
        self.client = APIClient()
        self.user = User.objects.create_user(
            username="lister", email="lister@example.com", password="StrongPass123"
        )
        self.other = User.objects.create_user(
            username="listed", email="listed@example.com", password="StrongPass123"
        )
        self.client.force_authenticate(self.user)

    def test_an_empty_list_is_still_paginated(self):
        response = self.client.get("/api/follows/?show=following")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        # The bug: an empty page is falsy, so the view fell through to the
        # unpaginated branch and answered with a bare array.
        self.assertIsInstance(response.data, dict)
        self.assertEqual(response.data["count"], 0)

    def test_followers_and_following_carry_the_same_keys(self):
        Follow.objects.create(follower=self.user, following=self.other)
        Follow.objects.create(follower=self.other, following=self.user)

        following = self.client.get("/api/follows/?show=following").data["results"][0]
        followers = self.client.get("/api/follows/?show=followers").data["results"][0]
        self.assertEqual(sorted(following.keys()), sorted(followers.keys()))
        for key in ("followers_count", "story_count", "is_following"):
            self.assertIn(key, followers)

    def test_a_user_cannot_follow_themselves(self):
        response = self.client.post("/api/follows/", {"username": self.user.username}, format="json")
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
