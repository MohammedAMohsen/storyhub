from rest_framework import serializers
from .models import Bookmark
from apps.stories.serializers import StorySerializer


class BookmarkCreateSerializer(serializers.Serializer):
    # allow_unicode, as the model's slug: DRF's default SlugField accepts
    # ASCII only, and every Arabic story was refused here with 400 — the
    # reader saw "something went wrong" when saving it.
    story_slug = serializers.SlugField(allow_unicode=True, max_length=100)


class BookmarkSerializer(serializers.ModelSerializer):
    story = StorySerializer(read_only=True)
    class Meta:
        model = Bookmark
        fields = ('saved_at', 'story')
