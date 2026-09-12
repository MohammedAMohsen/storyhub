from django.db import IntegrityError, transaction
from django.utils.crypto import get_random_string
from django.utils.text import slugify
from rest_framework import serializers
from .models import User
from .tasks import send_change_email


NUMBERED_USERNAME_ATTEMPTS = 5


def username_candidates(email):
    """Yield usernames to try for `email`, best first.

    Two things the previous version got wrong:

    * `slugify` without `allow_unicode` empties a non-ASCII local part, so
      `محمد@example.com` produced the username `""`.
    * checking `.exists()` and then inserting is a race — two signups a
      millisecond apart both see the name free.
    """
    base = slugify(email.split("@")[0], allow_unicode=True)[:24] or "user"
    yield base
    for counter in range(1, NUMBERED_USERNAME_ATTEMPTS):
        yield f"{base}{counter}"
    yield f"{base}{get_random_string(5, '0123456789')}"


def create_user_with_unique_username(email, **fields):
    """Create a user, retrying the username if another signup wins the race."""
    for candidate in username_candidates(email):
        if User.objects.filter(username=candidate).exists():
            continue
        try:
            with transaction.atomic():
                return User.objects.create(email=email, username=candidate, **fields)
        except IntegrityError:
            if not User.objects.filter(username=candidate).exists():
                raise
    raise IntegrityError(f"Could not allocate a username for {email!r}.")


def change_user_email(user, pending_email):
    user.pending_email = pending_email
    user.save(update_fields=["pending_email"])
    # Queued only once the row is actually committed. Sent inline, the worker
    # can pick the job up before the transaction lands and read a stale row —
    # and a broker outage would 500 a request whose write already succeeded.
    transaction.on_commit(lambda: send_change_email.delay(user.pk))


def confirm_user_email(user):
    if User.objects.filter(email=user.pending_email).exclude(pk=user.pk).exists():
        raise serializers.ValidationError("Email already exists.")
    user.email = user.pending_email
    user.pending_email = None
    user.save(update_fields=["email", "pending_email"])
