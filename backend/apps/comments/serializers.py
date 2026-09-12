from rest_framework import serializers
from .models import Comment


# TextField has no length of its own, so without this a single comment could
# carry megabytes into the database and into every reader's payload.
COMMENT_MAX_LENGTH = 2000


class CommentWriteSerializer(serializers.ModelSerializer):
    class Meta:
        model = Comment
        fields = ('content','parent')

    def validate_content(self, value):
        value = value.strip()
        if not value:
            raise serializers.ValidationError("A comment cannot be empty.")
        if len(value) > COMMENT_MAX_LENGTH:
            raise serializers.ValidationError(
                f"A comment must be under {COMMENT_MAX_LENGTH} characters."
            )
        return value

    def validate(self, attrs):
        parent = attrs.get("parent")
        if parent:
            if parent.parent is not None:
                raise serializers.ValidationError("Replies cannot have replies.")
            story = self.context.get('story')
            if story and parent.story != story:
                raise serializers.ValidationError("You cannot reply to a comment from another story.")
        return attrs


class CommentSerializer(serializers.ModelSerializer):
    username = serializers.CharField(source='user.username')
    full_name = serializers.CharField(source='user.get_full_name')
    avatar = serializers.ImageField(source='user.profile.avatar')
    # Free: the queryset already select_related's user__profile for the avatar.
    is_verified = serializers.BooleanField(
        source='user.profile.is_identity_verified', read_only=True
    )
    replies_count = serializers.IntegerField(read_only=True)
    # All three are annotations from CommentViewSet.base_queryset, not model
    # fields — the database computes them once per page instead of the
    # serializer asking two extra questions per comment.
    likes_count = serializers.IntegerField(read_only=True)
    is_liked = serializers.BooleanField(read_only=True)

    class Meta:
        model = Comment
        fields = (
            'id', 'username', 'full_name', 'avatar', 'is_verified', 'content',
            'created_at', 'updated_at','parent', 'replies_count',
            'likes_count', 'is_liked',
        )
