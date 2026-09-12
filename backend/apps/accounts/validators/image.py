import os
from rest_framework import serializers


MAX_AVATAR_SIZE = 10 * 1024 * 1024
ALLOWED_EXTENSIONS = {
    ".jpg",
    ".jpeg",
    ".png",
    ".webp",
}

def validate_avatar_cover(file):
    if file.size > MAX_AVATAR_SIZE:
        raise serializers.ValidationError( "Avatar size must not exceed 10 MB.")
    extension = os.path.splitext(file.name)[1].lower()
    if extension not in ALLOWED_EXTENSIONS:
        raise serializers.ValidationError("Unsupported image format.")
    return file


MAX_COVER_SIZE = 10 * 1024 * 1024

def validate_story_cover(file):
    """The limit said 50 MB, the message said 10, and it called a cover an
    avatar. The frontend refuses anything over 10 MB, so 10 is the real rule."""
    if not file:
        return file
    if file.size > MAX_COVER_SIZE:
        raise serializers.ValidationError("Cover size must not exceed 10 MB.")
    extension = os.path.splitext(file.name)[1].lower()
    if extension not in ALLOWED_EXTENSIONS:
        raise serializers.ValidationError("Unsupported image format.")
    return file

MAX_BODY_IMAGE_SIZE = 10 * 1024 * 1024

def validate_story_body_image(file):
    """Guards the editor's inline-image upload."""
    if file.size > MAX_BODY_IMAGE_SIZE:
        raise serializers.ValidationError("Image size must not exceed 10 MB.")
    extension = os.path.splitext(file.name)[1].lower()
    if extension not in ALLOWED_EXTENSIONS:
        raise serializers.ValidationError("Unsupported image format.")
    return file
