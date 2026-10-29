"""Where uploads live when the host has no disk worth keeping.

A free container host wipes its filesystem on every restart, so with
`MEDIA_S3_BUCKET` set (see settings.py) every upload — avatars, covers,
pictures in a story — is written to an S3-compatible bucket (Backblaze B2)
instead of MEDIA_ROOT.

One thing is deliberately NOT moved: the address. A story's HTML stores its
pictures as `/media/story/body/<name>.webp`, and the API hands out
`/media/user/avatars/<name>.webp` for profiles. Rewriting every stored story
to a bucket URL would be a risky change to real data, and it would tie the
content to one provider for ever. So the storage reports the same `/media/…`
address as the disk did, and `config.hosting.media_redirect` answers it with a
redirect to the bucket. Existing content keeps working untouched, and moving
to another bucket later means changing one setting.

The bucket is PRIVATE (a public Backblaze bucket needs a payment method on the
account). So the redirect points at a *signed* address that works for an hour:
the signature is computed locally from the application key — no request to
Backblaze is made to produce it.
"""

from django.conf import settings
from django.utils.encoding import filepath_to_uri
from storages.backends.s3 import S3Storage


class MediaBucketStorage(S3Storage):
    """S3Storage whose public address is the site's own /media/ path."""

    def url(self, name, parameters=None, expire=None, http_method=None):
        return settings.MEDIA_URL + filepath_to_uri(name)

    def signed_url(self, name, expire):
        """A bucket address for `name` that stops working after `expire` seconds."""
        return super().url(name, expire=expire)
