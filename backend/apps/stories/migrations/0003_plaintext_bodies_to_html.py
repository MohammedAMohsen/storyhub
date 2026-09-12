"""Carries v1's plain-text story bodies into the HTML the editor now speaks.

v1 stored the body as plain text and the reader split it on newlines to make
paragraphs. v2 stores HTML. Left alone, every existing story would render as
one unbroken wall of text, because HTML collapses newlines.

Doing this as a data migration rather than "detect the old format when
rendering" is deliberate: a detection branch is a permanent fork in the code
that nobody ever gets to delete, and it would have to live in every place that
touches a body. Converting once means the rest of the system only knows one
format.
"""

from django.db import migrations

from apps.stories.sanitize import text_to_html

# A body that already starts with a block tag came from the new editor.
ALREADY_HTML = ("<p", "<h2", "<h3", "<ul", "<ol", "<blockquote", "<pre", "<img", "<hr")


def to_html(apps, schema_editor):
    Story = apps.get_model("stories", "Story")
    for story in Story.objects.all().iterator():
        body = (story.content or "").strip()
        if not body or body.startswith(ALREADY_HTML):
            continue
        story.content = text_to_html(body)
        story.save(update_fields=["content"])


def noop(apps, schema_editor):
    """Not reversible in a meaningful way.

    Going back would mean stripping tags, and the paragraph structure the
    forward pass just created would be lost again — so backwards is a no-op
    rather than a lie.
    """


class Migration(migrations.Migration):

    dependencies = [("stories", "0002_storyimage")]

    operations = [migrations.RunPython(to_html, noop)]
