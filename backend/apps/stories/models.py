from django.conf import settings
from django.contrib.contenttypes.fields import GenericRelation
from django.db import IntegrityError, models, transaction
from django.db.models import Exists, OuterRef, Q
from django.utils import timezone
from django.utils.crypto import get_random_string
from django.utils.html import strip_tags
from django.utils.text import slugify
from apps.likes.models import Like


# How many numbered candidates to try before falling back to random noise.
NUMBERED_SLUG_ATTEMPTS = 5


def slug_candidates(title, max_length):
    """Yield slugs to try for `title`, best first.

    `allow_unicode=True` is the whole point: without it `slugify` strips every
    non-ASCII letter, so an Arabic title collapses to an empty string and the
    story ends up with an unreachable empty slug.
    """
    base = slugify(title, allow_unicode=True)[: max_length - 8] or "story"
    yield base
    for counter in range(1, NUMBERED_SLUG_ATTEMPTS):
        yield f"{base}-{counter}"
    # Last resort: if five writers published the same title at the same moment,
    # stop making them queue and give this one its own suffix.
    yield f"{base}-{get_random_string(6, 'abcdefghijklmnopqrstuvwxyz0123456789')}"


def save_with_unique_slug(instance, source, *args, **kwargs):
    """Save `instance`, allocating a unique slug from `source` first.

    A plain "look for a free slug, then insert" has a race in it: two requests
    can both find the same slug free and both try to insert it, and the second
    one raises IntegrityError. Checking first is still worth doing — it keeps
    the common case to one query — but the insert itself has to be able to fail
    and try the next candidate. That is what the try/except is for.
    """
    model = type(instance)
    for candidate in slug_candidates(source, model._meta.get_field("slug").max_length):
        if model.objects.filter(slug=candidate).exists():
            continue
        instance.slug = candidate
        try:
            with transaction.atomic():
                return super(model, instance).save(*args, **kwargs)
        except IntegrityError:
            # Only swallow this if the slug is what collided; any other broken
            # constraint must keep travelling.
            if not model.objects.filter(slug=candidate).exists():
                raise
    raise IntegrityError(f"Could not allocate a unique slug for {source!r}.")


class Category(models.Model):
    name = models.CharField(max_length=50, unique=True)
    # The Arabic label, shown when the interface is Arabic. Categories are a
    # small fixed set the owner manages from the admin, so their translation
    # lives with them here — not in a frontend dictionary that would need a
    # deploy every time a category is added. `name` stays the stable key used
    # in URLs and filters; only the *label* changes with the language.
    name_ar = models.CharField("Arabic name", max_length=50, blank=True, default="")
    slug = models.SlugField(max_length=60, unique=True, blank=True, allow_unicode=True)

    class Meta:
        verbose_name_plural = "Categories"
        ordering = ["name"]

    def save(self, *args, **kwargs):
        if self.slug:
            return super().save(*args, **kwargs)
        return save_with_unique_slug(self, self.name, *args, **kwargs)

    def __str__(self):
        return self.name


class Tag(models.Model):
    name = models.CharField(max_length=30, unique=True)
    class Meta:
        ordering = ["name"]

    def __str__(self):
        return self.name


class StoryImage(models.Model):
    """An image dropped into a story body from the editor.

    Stored as a row rather than a loose file so that the upload is attributable
    to a user and so django-cleanup removes the file when the row goes.
    """

    author = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='story_images'
    )
    image = models.ImageField(upload_to='story/body/')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return self.image.name


class StoryQuerySet(models.QuerySet):
    """The one place that knows who may read a story.

    Every read path — the feeds, a writer's page, a direct link, and every
    like, comment and bookmark — used to carry its own copy of "published, or
    mine". Visibility adds a third clause, and seven copies of a three-clause
    rule is how a comment ends up allowed on a story its author cannot see.
    So the rule lives here, once, and the views ask for it.
    """

    def visible_to(self, user, *, with_own_unpublished=False):
        """Published stories `user` may read.

        Public ones for everyone; followers-only ones for the author and for
        the people who follow the author. `with_own_unpublished` adds the
        user's own drafts and archived stories — the direct link, the like
        button and the comment thread let an author at their own work in any
        state, the feeds never do.
        """
        published = Q(status=Story.StatusChoices.PUBLISHED)
        public = Q(visibility=Story.VisibilityChoices.PUBLIC)
        if user is None or not user.is_authenticated:
            return self.filter(published & public)

        # Imported here: follows imports nothing from stories, but keeping the
        # dependency one-way at module level costs nothing.
        from apps.follows.models import Follow

        follows_author = Exists(
            Follow.objects.filter(follower=user, following=OuterRef("author_id"))
        )
        allowed = published & (public | Q(author=user) | Q(follows_author))
        if with_own_unpublished:
            allowed |= Q(author=user)
        return self.filter(allowed)


class Story(models.Model):
    class StatusChoices(models.TextChoices):
        DRAFT = 'Draft'
        PUBLISHED = 'Published'
        ARCHIVED = 'Archived'

    class VisibilityChoices(models.TextChoices):
        PUBLIC = 'Public'
        FOLLOWERS = 'Followers'

    author = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='stories')
    # Optional since 2026-09: some people never find a title for what they
    # wrote and gave up rather than publish. Untitled, the story's text is
    # its face — on the card, on its page, and in the slug below.
    title = models.CharField(max_length=100, blank=True, default="")
    content = models.TextField(blank=False)
    slug = models.SlugField(max_length=100, unique=True, blank=True, allow_unicode=True)
    category = models.ForeignKey(Category, related_name='stories', blank=True, null=True, on_delete=models.SET_NULL)
    tags = models.ManyToManyField(Tag, related_name='stories', blank=True)
    status = models.CharField(max_length=10, choices=StatusChoices.choices, default=StatusChoices.DRAFT)
    # Who may read it once published: everyone, or only the author's followers.
    # The audience is the writer's to change at any time, before or after
    # publishing; StoryQuerySet.visible_to() is where it takes effect.
    visibility = models.CharField(
        max_length=10, choices=VisibilityChoices.choices, default=VisibilityChoices.PUBLIC
    )
    cover = models.ImageField(upload_to='story/cover/', blank=True)
    likes = GenericRelation(Like, related_query_name='story')
    # Set the first time the story is published and never again, so that
    # "tell the followers" fires once — not on every later edit, and not again
    # when an archived story comes back.
    published_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    objects = StoryQuerySet.as_manager()

    class Meta:
        ordering = ["-created_at"]
        verbose_name = "Story"
        verbose_name_plural = "Stories"

    def save(self, *args, **kwargs):
        first_publish = (
            self.status == self.StatusChoices.PUBLISHED and self.published_at is None
        )
        if first_publish:
            self.published_at = timezone.now()
            update_fields = kwargs.get("update_fields")
            if update_fields is not None:
                kwargs["update_fields"] = {*update_fields, "published_at"}

        # The slug is allocated once and never follows a retitling: a published
        # URL that changes under its readers is a broken URL. Untitled, it
        # comes from the first words of the text instead.
        if self.slug:
            super().save(*args, **kwargs)
        else:
            save_with_unique_slug(self, self.title or self.opening_words(), *args, **kwargs)

        if first_publish:
            from .tasks import notify_followers_of_story

            # After commit, or a worker could look the story up before the
            # row is visible to it.
            transaction.on_commit(lambda: notify_followers_of_story.delay(self.pk))

    def opening_words(self, count=6):
        """The first few words of the body, tags stripped — what stands in
        for a title where there is none."""
        return " ".join(strip_tags(self.content).split()[:count])

    def __str__(self):
        return self.title or self.opening_words()
