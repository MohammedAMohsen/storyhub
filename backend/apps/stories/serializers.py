from rest_framework import serializers
from apps.accounts.validators import validate_story_body_image, validate_story_cover
from .sanitize import clean_story_html, is_blank, localise_media
from .models import Story, StoryImage, Category, Tag


# Nothing capped this before: a single request could create thousands of Tag
# rows, and they are global — every story's tag list would carry the debris.
MAX_TAGS_PER_STORY = 10


class TagField(serializers.Field):
    def to_representation(self, value):
        return [tag.name for tag in value.all()]
    
    def to_internal_value(self, data):
        if not isinstance(data, list):
            raise serializers.ValidationError("Tags must be a list of texts.")
        if len(data) > MAX_TAGS_PER_STORY:
            raise serializers.ValidationError(
                f"A story can carry at most {MAX_TAGS_PER_STORY} tags."
            )
        tags = []
        seen_names = set()
        for raw_name in data:
            name = raw_name.strip().lower()
            if not name:
                continue
            if len(name) > 30:
                raise serializers.ValidationError(f"The tag '{name}' is too long (30 characters maximum).")
            if name in seen_names:
                continue
            seen_names.add(name)
            tag,_ = Tag.objects.get_or_create(name=name)
            tags.append(tag)
        return tags


class StoryWriteSerializer(serializers.ModelSerializer):
    tags = TagField(required=False)
    cover = serializers.ImageField(required=False, allow_null=True)
    class Meta:
        model = Story
        fields = ('slug', 'title', 'content', 'category', 'tags', 'cover', 'status', 'visibility')
        read_only_fields = ('slug',)

    def validate_cover(self, value):
        return validate_story_cover(value)

    def validate_content(self, value):
        """The one gate every story body passes through.

        It lives on the serializer rather than in the view because *every*
        write reaches the model through here — create, update, the admin's API,
        a future import — so there is no second door to remember to lock.
        """
        markup = clean_story_html(value)
        markup = localise_media(markup, self.context.get('request'))
        if is_blank(markup):
            raise serializers.ValidationError("The story body cannot be empty.")
        return markup

    def create(self, validated_data):
        tags = validated_data.pop('tags', [])
        story = Story.objects.create(**validated_data)
        story.tags.set(tags)
        return story

    def update(self, instance, validated_data):
        tags = validated_data.pop('tags', None)
        instance = super().update(instance, validated_data)
        if tags is not None:
            instance.tags.set(tags)
        return instance


class StorySerializer(serializers.ModelSerializer):
    username = serializers.CharField(source='author.username')
    full_name = serializers.CharField(source='author.get_full_name')
    avatar = serializers.ImageField(source='author.profile.avatar')
    # Read straight off the author's profile — no extra query, because the feed
    # already select_related's author__profile for the avatar.
    is_verified = serializers.BooleanField(
        source='author.profile.is_identity_verified', read_only=True
    )
    category = serializers.SerializerMethodField(read_only=True)
    # The category's slug is what the front end puts in a filter URL —
    # `?category=failure-lessons`, not `?category=Failure%20%26%20Lessons`.
    # The name stays too: it is the label, and the editor matches on it.
    category_slug = serializers.SerializerMethodField(read_only=True)
    tags = TagField(read_only=True)
    comments_count = serializers.IntegerField(read_only=True)
    likes_count = serializers.IntegerField(read_only=True)
    is_liked = serializers.BooleanField(read_only=True)
    is_saved = serializers.BooleanField(read_only=True)
    is_following = serializers.BooleanField(read_only=True)
    class Meta:
        model = Story
        fields = (
            'username', 'full_name', 'avatar', 'is_verified', 'slug',
            'title', 'content', 'category', 'category_slug', 'tags',
            'cover','status', 'visibility', 'created_at', 'updated_at',
            'comments_count', 'likes_count', 'is_liked',
            'is_saved', 'is_following'
        )
    def get_category(self, obj):
        return obj.category.name if obj.category else None

    def get_category_slug(self, obj):
        return obj.category.slug if obj.category else None


class CategorySerializer(serializers.ModelSerializer):
    class Meta:
        model = Category
        fields = ('id', 'name', 'name_ar', 'slug')

class TagSerializer(serializers.ModelSerializer):
    class Meta:
        model = Tag
        fields = ('id',"name")

class StoryImageSerializer(serializers.ModelSerializer):
    """Uploads one inline image and answers with the URL to embed.

    The URL is absolute so the picture appears in the editor straight away;
    what finally gets stored is made relative again when the body is saved.
    """

    url = serializers.SerializerMethodField(read_only=True)

    class Meta:
        model = StoryImage
        fields = ('id', 'image', 'url')
        extra_kwargs = {'image': {'write_only': True}}

    def validate_image(self, value):
        return validate_story_body_image(value)

    def get_url(self, obj):
        request = self.context.get('request')
        return request.build_absolute_uri(obj.image.url) if request else obj.image.url
