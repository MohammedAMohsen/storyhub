"""Housekeeping for the editor's inline images.

A `StoryImage` is uploaded the moment the writer picks it, before the story
is saved — so nothing ties the row to a story except the `src` inside the
story's HTML. Every way of ending up with a file nobody references (deleted
from the body before saving, page abandoned, story deleted) is covered by one
rule, run once a day: a row older than a day whose file is mentioned in no
story's body is an orphan, and goes. Deleting the row deletes the file too
(django-cleanup).

The day of grace matters: a writer can spend hours on a draft that lives only
in their browser, with the images already uploaded. Sweeping younger rows
would pull pictures out from under a story still being written.
"""

from datetime import timedelta

from celery import shared_task
from django.contrib.contenttypes.models import ContentType
from django.utils import timezone

from apps.follows.models import Follow
from apps.notifications.models import Notification

from .models import Story, StoryImage

GRACE = timedelta(hours=24)


@shared_task
def delete_orphaned_story_images():
    """Delete `StoryImage` rows (and files) no story body refers to.

    Returns how many were removed, so the number shows in the worker's log.
    One `EXISTS` query per candidate: the set is small — only images older
    than a day that a sweep has not already taken — and drafts count as
    references, which a join could not express any more simply.
    """
    cutoff = timezone.now() - GRACE
    removed = 0
    for image in StoryImage.objects.filter(created_at__lt=cutoff).iterator():
        # `image.name` is the storage path ("story/body/photo.webp"); the body
        # holds it under MEDIA_URL ("/media/story/body/photo.webp"), so a
        # substring match is exact — the folder prefix rules out a shorter
        # name matching inside a longer one.
        if Story.objects.filter(content__contains=image.image.name).exists():
            continue
        image.delete()
        removed += 1
    return removed


@shared_task
def notify_followers_of_story(story_id):
    """Tell everyone who follows the author that a story is out.

    Fired from Story.save() the first time a story is published — after
    commit, so the row is there when the worker looks. One INSERT for all the
    followers rather than one per follower; a writer with a large following
    would otherwise hold a worker for seconds. Public and followers-only
    stories both qualify: a follower can read either.
    """
    story = (
        Story.objects.filter(pk=story_id, status=Story.StatusChoices.PUBLISHED)
        .select_related("author")
        .first()
    )
    if story is None:
        return 0
    followers = Follow.objects.filter(following=story.author).values_list("follower_id", flat=True)
    story_type = ContentType.objects.get_for_model(Story)
    notifications = [
        Notification(
            recipient_id=follower_id,
            actor=story.author,
            verb=Notification.VerbChoices.STORY_PUBLISHED,
            content_type=story_type,
            object_id=str(story.pk),
        )
        for follower_id in followers
    ]
    Notification.objects.bulk_create(notifications, batch_size=500)
    return len(notifications)

