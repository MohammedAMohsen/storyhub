"""Put the default profile picture and cover where the model expects them.

`Profile.avatar` and `Profile.cover` default to two files in media storage —
the rule the whole interface relies on is "a profile always has a picture".
Those files are part of the application, not of anyone's uploads, but media
storage is never in the repository; the first server came up without them and
every new account showed a broken image. The files ship in
apps/accounts/defaults/ and this command puts them into media storage, once,
on every deploy (deploy.sh runs it after migrate). Existing files are left
alone, so a deliberately replaced default survives.

It goes through Django's storage API rather than copying into MEDIA_ROOT, so
the same command seeds the local disk on a laptop and the bucket on a host
whose uploads live there.
"""

from pathlib import Path

from django.core.files import File
from django.core.files.storage import default_storage
from django.core.management.base import BaseCommand

from apps.accounts.models import Profile

SOURCE = Path(__file__).resolve().parents[2] / "defaults"


class Command(BaseCommand):
    help = "Store the default avatar and cover in media storage if they are missing."

    def handle(self, *args, **options):
        for field in ("avatar", "cover"):
            relative = Profile._meta.get_field(field).default
            if default_storage.exists(relative):
                self.stdout.write(f"present  {relative}")
                continue
            with open(SOURCE / Path(relative).name, "rb") as source:
                stored = default_storage.save(relative, File(source))
            # `save` never overwrites; the name it returns differs from the one
            # asked for only if something appeared in between. Say so loudly.
            if stored != relative:
                self.stdout.write(self.style.WARNING(f"stored as {stored}, expected {relative}"))
            else:
                self.stdout.write(self.style.SUCCESS(f"copied   {relative}"))
