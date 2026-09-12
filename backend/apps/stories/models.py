from django.conf import settings
from django.contrib.contenttypes.fields import GenericRelation
from django.db import IntegrityError, models, transaction
from django.utils.crypto import get_random_string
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


class Story(models.Model):
    class StatusChoices(models.TextChoices):
        DRAFT = 'Draft'
        PUBLISHED = 'Published'
        ARCHIVED = 'Archived'
    
    author = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='stories')
    title = models.CharField(max_length=100, blank=False)
    content = models.TextField(blank=False)
    slug = models.SlugField(max_length=100, unique=True, blank=True, allow_unicode=True)
    category = models.ForeignKey(Category, related_name='stories', blank=True, null=True, on_delete=models.SET_NULL)
    tags = models.ManyToManyField(Tag, related_name='stories', blank=True)
    status = models.CharField(max_length=10, choices=StatusChoices.choices, default=StatusChoices.DRAFT)
    cover = models.ImageField(upload_to='story/cover/', blank=True)
    likes = GenericRelation(Like, related_query_name='story')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]
        verbose_name = "Story"
        verbose_name_plural = "Stories"

    def save(self, *args, **kwargs):
        # The slug is allocated once and never follows a retitling: a published
        # URL that changes under its readers is a broken URL.
        if self.slug:
            return super().save(*args, **kwargs)
        return save_with_unique_slug(self, self.title, *args, **kwargs)

    def __str__(self):
        return self.title
