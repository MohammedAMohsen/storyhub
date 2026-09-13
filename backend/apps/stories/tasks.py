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
from django.utils import timezone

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
