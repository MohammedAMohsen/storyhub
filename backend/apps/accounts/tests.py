from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.test import TestCase
from rest_framework import status
from rest_framework.test import APIClient

from .services import username_candidates

User = get_user_model()


class UsernameGenerationTests(TestCase):
    """The username is derived from the email, and must always be usable."""

    def test_a_non_ascii_local_part_still_yields_a_username(self):
        first = next(username_candidates("محمد@example.com"))
        self.assertTrue(first)
        self.assertNotEqual(first, "")

    def test_an_unslugifiable_local_part_falls_back(self):
        self.assertEqual(next(username_candidates("...@example.com")), "user")

    def test_candidates_are_all_distinct(self):
        candidates = list(username_candidates("mohammed@example.com"))
        self.assertEqual(len(candidates), len(set(candidates)))
        self.assertEqual(candidates[0], "mohammed")


class ConfirmEmailChangeTests(TestCase):
    """A malformed confirmation link is the client's mistake, not a crash."""

    def setUp(self):
        self.client = APIClient()

    def post(self, uid, token="whatever"):
        return self.client.post(
            "/auth/users/confirm-email-change/",
            {"uid": uid, "token": token},
            format="json",
        )

    def test_a_garbled_uid_is_a_400_not_a_500(self):
        self.assertEqual(self.post("!!!not-base64!!!").status_code, status.HTTP_400_BAD_REQUEST)

    def test_a_uid_that_is_not_a_number_is_a_400(self):
        # "aGVsbG8=" decodes to "hello", which is not a primary key.
        self.assertEqual(self.post("aGVsbG8=").status_code, status.HTTP_400_BAD_REQUEST)


class LoginThrottleTests(TestCase):
    """The login endpoint is the one place guessing pays, so it has a budget."""

    def setUp(self):
        self.client = APIClient()
        User.objects.create_user(
            username="throttled", email="throttled@example.com", password="StrongPass123"
        )

    def test_repeated_failures_are_eventually_refused(self):
        codes = [
            self.client.post(
                "/auth/jwt/create/",
                {"email": "throttled@example.com", "password": "wrong"},
                format="json",
            ).status_code
            for _ in range(12)
        ]
        self.assertIn(status.HTTP_429_TOO_MANY_REQUESTS, codes)


class ProfilePictureClearingTests(TestCase):
    """Removing a picture must land on the default, not on nothing."""

    def setUp(self):
        self.client = APIClient()
        self.user = User.objects.create_user(
            username="pictures", email="pictures@example.com", password="StrongPass123"
        )
        self.client.force_authenticate(self.user)
        self.profile = self.user.profile

    def default_for(self, field):
        return self.user.profile._meta.get_field(field).default

    def test_clearing_an_avatar_restores_the_default(self):
        self.profile.avatar = "user/avatars/something-custom.png"
        self.profile.save(update_fields=["avatar"])

        response = self.client.patch("/api/profile/me/", {"clear_avatar": True}, format="json")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.profile.refresh_from_db()
        self.assertEqual(self.profile.avatar.name, self.default_for("avatar"))

    def test_clearing_a_cover_restores_the_default(self):
        self.profile.cover = "user/cover/something-custom.png"
        self.profile.save(update_fields=["cover"])

        response = self.client.patch("/api/profile/me/", {"clear_cover": True}, format="json")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.profile.refresh_from_db()
        self.assertEqual(self.profile.cover.name, self.default_for("cover"))

    def test_not_asking_to_clear_leaves_the_picture_alone(self):
        self.profile.avatar = "user/avatars/keep-me.png"
        self.profile.save(update_fields=["avatar"])

        response = self.client.patch("/api/profile/me/", {"bio": "hello"}, format="json")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.profile.refresh_from_db()
        self.assertEqual(self.profile.avatar.name, "user/avatars/keep-me.png")

    def test_a_profile_always_reports_a_picture(self):
        """The rule the frontend is allowed to rely on."""
        self.client.patch("/api/profile/me/", {"clear_avatar": True}, format="json")
        response = self.client.get("/api/profile/me/")
        self.assertTrue(response.data["avatar"])
        self.assertTrue(response.data["cover"])


class InactiveAccountLoginTests(TestCase):
    """Three failures used to look identical. Only one of them should.

    The security line this class draws: an unknown email and a wrong password
    must stay indistinguishable, because the caller has proved nothing. A
    correct password on an unactivated account is a different case — the caller
    has proved they own it — and answering "no such account" there is what
    stranded the owner.
    """

    def setUp(self):
        # Throttle history lives in the cache, and the login-rate test in this
        # module fills it. Without this, whichever class runs second sees 429.
        cache.clear()
        self.client = APIClient()
        self.active = User.objects.create_user(
            username="active_one", email="active@example.com", password="StrongPass123"
        )
        self.inactive = User.objects.create_user(
            username="inactive_one", email="inactive@example.com", password="StrongPass123"
        )
        self.inactive.is_active = False
        self.inactive.save(update_fields=["is_active"])

    def login(self, email, password):
        return self.client.post(
            "/auth/jwt/create/", {"email": email, "password": password}, format="json"
        )

    def test_correct_password_on_an_unactivated_account_says_so(self):
        response = self.login("inactive@example.com", "StrongPass123")
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(response.data["code"], "account_inactive")

    def test_a_wrong_password_never_reveals_that_the_account_exists(self):
        known = self.login("inactive@example.com", "WrongPassword123")
        unknown = self.login("nobody@example.com", "WrongPassword123")
        self.assertEqual(known.status_code, status.HTTP_401_UNAUTHORIZED)
        self.assertEqual(unknown.status_code, status.HTTP_401_UNAUTHORIZED)
        # Identical down to the body: no code, no differing wording.
        self.assertEqual(known.data, unknown.data)
        self.assertNotIn("code", known.data)

    def test_an_active_account_still_signs_in(self):
        response = self.login("active@example.com", "StrongPass123")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn("access", response.data)
        self.assertIn("refresh", response.data)

    def test_an_unactivated_account_gets_no_tokens(self):
        response = self.login("inactive@example.com", "StrongPass123")
        self.assertNotIn("access", response.data)
        self.assertNotIn("refresh", response.data)

from io import BytesIO

from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import SimpleTestCase
from PIL import Image

from apps.accounts.validators.image import shrink


class ShrinkTests(SimpleTestCase):
    """Builds a picture in memory, runs it through `shrink`, reads it back."""

    def upload(self, width, height, fmt="JPEG"):
        buffer = BytesIO()
        Image.new("RGB", (width, height), "teal").save(buffer, format=fmt)
        return SimpleUploadedFile(f"photo.{fmt.lower()}", buffer.getvalue())

    def test_large_picture_is_capped_and_re_encoded_as_webp(self):
        result = shrink(self.upload(4000, 2500), 1600)
        stored = Image.open(BytesIO(result.read()))
        self.assertEqual(stored.format, "WEBP")
        self.assertEqual(stored.size, (1600, 1000))
        self.assertTrue(result.name.endswith(".webp"))

    def test_small_picture_is_never_enlarged(self):
        result = shrink(self.upload(300, 200), 1600)
        self.assertEqual(Image.open(BytesIO(result.read())).size, (300, 200))

    def test_non_image_is_refused(self):
        from rest_framework.exceptions import ValidationError
        with self.assertRaises(ValidationError):
            shrink(SimpleUploadedFile("photo.jpg", b"not an image at all"), 1600)

class SeedMediaDefaultsTests(SimpleTestCase):
    """The two default pictures must land exactly where the model points."""

    def test_defaults_are_copied_into_media_root(self):
        from pathlib import Path
        from django.conf import settings
        from django.core.management import call_command
        from apps.accounts.models import Profile

        call_command("seed_media_defaults", verbosity=0)
        for field in ("avatar", "cover"):
            path = Path(settings.MEDIA_ROOT) / Profile._meta.get_field(field).default
            self.assertTrue(path.exists(), f"{field} default missing at {path}")
            self.assertGreater(path.stat().st_size, 1000)


class PeopleSearchTests(TestCase):
    """`/api/profile/?search=` finds people; without a term it is not a directory."""

    def setUp(self):
        for username, first, last in (
            ("noor", "Noor", "Mohsen"),
            ("hasen", "Hasen", "Bader"),
            ("ghost", "Gone", "Away"),
        ):
            User.objects.create_user(
                username=username, email=f"{username}@example.com", password="StrongPass123",
                first_name=first, last_name=last,
            )
        User.objects.filter(username="ghost").update(is_active=False)
        self.client = APIClient()

    def results(self, query=""):
        return self.client.get("/api/profile/", {"search": query} if query else {}).data["results"]

    def test_no_term_lists_nobody(self):
        self.assertEqual(self.results(), [])
        self.assertEqual(self.results("n"), [])

    def test_username_and_names_match_by_prefix(self):
        self.assertEqual([r["username"] for r in self.results("noo")], ["noor"])
        self.assertEqual([r["username"] for r in self.results("Bader")], ["hasen"])
        self.assertEqual([r["username"] for r in self.results("noor mohsen")], ["noor"])

    def test_inactive_accounts_are_not_found(self):
        self.assertEqual(self.results("gho"), [])
