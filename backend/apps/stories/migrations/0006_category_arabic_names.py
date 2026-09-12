"""Arabic labels for the categories that existed when the field was added.

A data migration rather than a fixture, so a fresh database gets them too.
Matched by the English name; a category that has since been renamed or
removed is simply skipped, and any category added later gets its Arabic
name from the admin form like every other field.
"""

from django.db import migrations

ARABIC = {
    "Achievement": "إنجاز",
    "Discussion": "نقاش",
    "Experience": "تجربة",
    "Failure & Lessons": "إخفاق ودروس",
    "Inspiration": "إلهام",
    "Opinion": "رأي",
    "Question": "سؤال",
}


def fill_arabic_names(apps, schema_editor):
    Category = apps.get_model("stories", "Category")
    for name, name_ar in ARABIC.items():
        Category.objects.filter(name=name, name_ar="").update(name_ar=name_ar)


def clear_arabic_names(apps, schema_editor):
    Category = apps.get_model("stories", "Category")
    Category.objects.filter(name__in=ARABIC.keys()).update(name_ar="")


class Migration(migrations.Migration):
    dependencies = [
        ("stories", "0005_category_name_ar"),
    ]

    operations = [
        migrations.RunPython(fill_arabic_names, clear_arabic_names),
    ]
