"""The seven original categories, so a fresh database starts with all nine.

They were created by hand in the admin on the development database, which is
why 0006 could only *label* them: on a brand-new database it found nothing
to label, and 0007 then added its two, leaving a site with two categories.
Same rule as 0007 — create only what is missing — so an existing database is
left exactly as it is.
"""

from django.core.cache import cache
from django.db import migrations
from django.utils.text import slugify

BASE = [
    ("Achievement", "إنجاز"),
    ("Discussion", "نقاش"),
    ("Experience", "تجربة"),
    ("Failure & Lessons", "إخفاق ودروس"),
    ("Inspiration", "إلهام"),
    ("Opinion", "رأي"),
    ("Question", "سؤال"),
]


def add_categories(apps, schema_editor):
    Category = apps.get_model("stories", "Category")
    for name, name_ar in BASE:
        Category.objects.get_or_create(
            name=name, defaults={"name_ar": name_ar, "slug": slugify(name)}
        )
    cache.delete("categories")


def remove_categories(apps, schema_editor):
    Category = apps.get_model("stories", "Category")
    Category.objects.filter(name__in=[n for n, _ in BASE], stories__isnull=True).delete()
    cache.delete("categories")


class Migration(migrations.Migration):
    dependencies = [
        ("stories", "0008_story_visibility"),
    ]

    operations = [
        migrations.RunPython(add_categories, remove_categories),
    ]
