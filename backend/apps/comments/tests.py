from django.contrib.auth import get_user_model
from django.contrib.contenttypes.models import ContentType
from django.db import connection
from django.test import TestCase
from django.test.utils import CaptureQueriesContext
from rest_framework import status
from rest_framework.test import APIClient

from apps.likes.models import Like
from apps.stories.models import Story
from .models import Comment

User = get_user_model()


class CommentRepliesTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.author = User.objects.create_user(
            username="cauthor", email="cauthor@example.com", password="StrongPass123"
        )
        self.story = Story.objects.create(
            author=self.author,
            title="A story that collects comments",
            content="<p>body</p>",
            status=Story.StatusChoices.PUBLISHED,
        )
        self.parent = Comment.objects.create(
            user=self.author, story=self.story, content="parent"
        )
        Comment.objects.create(
            user=self.author, story=self.story, parent=self.parent, content="reply"
        )

    def test_replies_carry_the_same_fields_as_top_level_comments(self):
        top = self.client.get(f"/api/comments/?story={self.story.slug}").data["results"][0]
        replies = self.client.get(f"/api/comments/{self.parent.id}/replies/").data["results"][0]
        # The bug: the replies action lost the annotation, and because
        # replies_count is read-only DRF dropped the field instead of raising.
        self.assertEqual(sorted(top.keys()), sorted(replies.keys()))

    def test_an_overlong_comment_is_rejected(self):
        self.client.force_authenticate(self.author)
        response = self.client.post(
            f"/api/comments/?story={self.story.slug}",
            {"content": "x" * 5000},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_a_blank_comment_is_rejected(self):
        self.client.force_authenticate(self.author)
        response = self.client.post(
            f"/api/comments/?story={self.story.slug}", {"content": "   "}, format="json"
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)


class CommentCounterTests(TestCase):
    """`replies_count`, `likes_count` and `is_liked` come from annotations.

    Two multi-valued joins share the row, so the counts are the part that
    silently goes wrong: without `distinct=True` each reply is counted once
    per like.
    """

    def setUp(self):
        self.client = APIClient()
        self.author = User.objects.create_user(
            username="counter", email="counter@example.com", password="StrongPass123"
        )
        self.story = Story.objects.create(
            author=self.author,
            title="A story whose comments get counted",
            content="<p>body</p>",
            status=Story.StatusChoices.PUBLISHED,
        )
        self.parent = Comment.objects.create(
            user=self.author, story=self.story, content="parent"
        )
        for index in range(2):
            Comment.objects.create(
                user=self.author,
                story=self.story,
                parent=self.parent,
                content=f"reply {index}",
            )
        self.likers = [self.author] + [
            User.objects.create_user(
                username=f"liker{index}",
                email=f"liker{index}@example.com",
                password="StrongPass123",
            )
            for index in range(2)
        ]
        content_type = ContentType.objects.get_for_model(Comment)
        for liker in self.likers:
            Like.objects.create(
                user=liker, content_type=content_type, object_id=str(self.parent.id)
            )

    def top_level(self):
        response = self.client.get(f"/api/comments/?story={self.story.slug}")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        return response.data["results"][0]

    def test_replies_are_not_multiplied_by_likes(self):
        comment = self.top_level()
        self.assertEqual(comment["replies_count"], 2)
        self.assertEqual(comment["likes_count"], 3)

    def test_a_guest_sees_is_liked_false(self):
        self.assertFalse(self.top_level()["is_liked"])

    def test_a_user_who_liked_the_comment_sees_is_liked_true(self):
        self.client.force_authenticate(self.likers[1])
        self.assertTrue(self.top_level()["is_liked"])

    def test_a_user_who_did_not_like_the_comment_sees_is_liked_false(self):
        stranger = User.objects.create_user(
            username="bystander", email="bystander@example.com", password="StrongPass123"
        )
        self.client.force_authenticate(stranger)
        self.assertFalse(self.top_level()["is_liked"])

    def test_the_replies_endpoint_carries_the_same_counters(self):
        self.client.force_authenticate(self.author)
        response = self.client.get(f"/api/comments/{self.parent.id}/replies/")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        reply = response.data["results"][0]
        self.assertEqual(reply["replies_count"], 0)
        self.assertEqual(reply["likes_count"], 0)
        self.assertFalse(reply["is_liked"])

    def test_the_counters_are_not_paid_for_per_comment(self):
        """The point of the annotations: a longer page is not a costlier one.

        Two things had to be removed before the number meant anything.

        django-silk records each request into its own tables and trims them as
        it goes, so it was issuing a shifting number of queries of its own and
        this test was measuring the profiler: the same passing code read as
        `19 != 20` one run and `19 > 18` the next. Silk is now excluded from
        test runs entirely, in settings.

        The throwaway request handles the rest — the first call in a process
        populates the ContentType cache, and that one-off cost would otherwise
        land on whichever request happened to run first.
        """
        self.client.force_authenticate(self.author)
        url = f"/api/comments/?story={self.story.slug}"

        self.client.get(url)  # warm-up, deliberately not measured

        with CaptureQueriesContext(connection) as one_comment:
            self.client.get(url)

        for index in range(5):
            Comment.objects.create(
                user=self.author, story=self.story, content=f"extra {index}"
            )
        with CaptureQueriesContext(connection) as six_comments:
            response = self.client.get(url)

        self.assertEqual(len(response.data["results"]), 6)
        self.assertEqual(
            len(six_comments.captured_queries), len(one_comment.captured_queries)
        )
