"""Upload validation and normalisation for every picture the site accepts.

Two jobs, one place. Validation: size and extension, before the file is
even opened. Normalisation: the file that reaches the database is never the
one the user sent — it is re-read, straightened, shrunk to a ceiling and
re-encoded as WebP. That makes a 4 MB phone photograph a ~100 KB file, gives
storage a single format, and drops the metadata a phone embeds (EXIF, with
GPS coordinates in it): a site that republishes that is leaking where its
users live.
"""

import os
from io import BytesIO

from django.core.files.base import ContentFile
from PIL import Image, ImageOps, UnidentifiedImageError
from rest_framework import serializers

MAX_UPLOAD_SIZE = 10 * 1024 * 1024
ALLOWED_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp"}

# The longest side a stored picture may have, per use. An avatar is drawn at
# 96px and zoomed at most to a lightbox; a cover spans the card at ~1200px.
AVATAR_MAX_SIDE = 512
COVER_MAX_SIDE = 1600
BODY_IMAGE_MAX_SIDE = 1600
WEBP_QUALITY = 82


def _check(file, label):
    if file.size > MAX_UPLOAD_SIZE:
        raise serializers.ValidationError(f"{label} size must not exceed 10 MB.")
    extension = os.path.splitext(file.name)[1].lower()
    if extension not in ALLOWED_EXTENSIONS:
        raise serializers.ValidationError("Unsupported image format.")


def shrink(file, max_side):
    """Return `file` straightened, no larger than `max_side`, as WebP."""
    try:
        image = Image.open(file)
        image.load()
    except (UnidentifiedImageError, OSError):
        raise serializers.ValidationError("The file is not a readable image.")

    # Apply the orientation a phone recorded in EXIF, then forget the EXIF.
    image = ImageOps.exif_transpose(image)
    # WebP keeps transparency, so only exotic modes (CMYK, palettes) convert.
    if image.mode not in ("RGB", "RGBA"):
        image = image.convert("RGBA" if "A" in image.mode else "RGB")
    image.thumbnail((max_side, max_side))

    buffer = BytesIO()
    image.save(buffer, format="WEBP", quality=WEBP_QUALITY, method=4)

    stem = os.path.splitext(os.path.basename(file.name))[0][:60] or "image"
    return ContentFile(buffer.getvalue(), name=f"{stem}.webp")


def validate_avatar_cover(file):
    _check(file, "Image")
    # The profile serializer uses one validator for both fields; the cover
    # ceiling is the larger of the two and does an avatar no harm.
    return shrink(file, COVER_MAX_SIDE)


def validate_story_cover(file):
    if not file:
        return file
    _check(file, "Cover")
    return shrink(file, COVER_MAX_SIDE)


def validate_story_body_image(file):
    """Guards the editor's inline-image upload."""
    _check(file, "Image")
    return shrink(file, BODY_IMAGE_MAX_SIDE)