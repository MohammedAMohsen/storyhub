"""Two kinds of story the original seven had no shelf for.

A reflection — the Arabic خاطرة — is neither an opinion nor an event, and was
being filed under both. Advice looks forward where "Failure & Lessons" looks
back. A data migration, like 0006, so a fresh database gets them too; each is
created only if a category of that name does not already exist.

The category list is cached (see signals.py). The signal that clears it does
not fire for the historical models a migration works with, so the cache is
cleared here by hand — otherwise a deployed site would keep serving the old
list for up to a week.
"""

from django.core.cache import cache
from django.db import migrations
from django.utils.text import slugify

NEW = [
    ("Reflection", "خاطرة"),
    ("Advice", "نصيحة"),
]


def add_categories(apps, schema_editor):
    Category = apps.get_model("stories", "Category")
    for name, name_ar in NEW:
        Category.objects.get_or_create(
            name=name, defaults={"name_ar": name_ar, "slug": slugify(name)}
        )
    cache.delete("categories")


def remove_categories(apps, schema_editor):
    Category = apps.get_model("stories", "Category")
    # Only ones still empty: a category that has stories is not this
    # migration's to take away.
    Category.objects.filter(name__in=[n for n, _ in NEW], stories__isnull=True).delete()
    cache.delete("categories")


class Migration(migrations.Migration):
    dependencies = [
        ("stories", "0006_category_arabic_names"),
    ]

    operations = [
        migrations.RunPython(add_categories, remove_categories),
    ]
