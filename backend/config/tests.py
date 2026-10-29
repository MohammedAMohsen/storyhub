"""Tests for the pieces that exist only for the free-hosting setup.

Each switch is off in the normal settings, so these turn it on for the length
of a test; the rest of the suite proves the switch being off changes nothing.
"""

import importlib
from io import StringIO

from django.core.management import call_command
from django.core.files.storage import default_storage
from django.test import RequestFactory, SimpleTestCase, TestCase, override_settings
from django.urls import clear_url_caches

import config.urls
from config.hosting import healthz, media_redirect
from config.settings import database_from_url
from config.storage import MediaBucketStorage
from django.http import Http404

SIGNED = "https://s3.example/story-media/user/avatars/me.webp?X-Amz-Signature=abc"


class HealthzTests(SimpleTestCase):
    def test_a_head_request_is_answered_too(self):
        # Uptime monitors often probe with HEAD; a 405 would read as "down".
        response = healthz(RequestFactory().head("/healthz"))
        self.assertEqual(response.status_code, 200)

    def test_answers_ok_without_touching_the_database(self):
        # SimpleTestCase forbids database access outright: if the view
        # queried anything, this test would fail with that error.
        response = healthz(RequestFactory().get("/healthz"))
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.content, b"ok")
        self.assertIn("no-store", response["Cache-Control"])


class MediaRedirectTests(SimpleTestCase):
    def get(self, path):
        return media_redirect(RequestFactory().get("/media/" + path), path)

    def test_redirects_to_a_signed_address_for_the_same_file(self):
        from unittest import mock

        with mock.patch("config.hosting.default_storage") as storage:
            storage.signed_url.return_value = SIGNED
            response = self.get("user/avatars/me one.webp")
        storage.signed_url.assert_called_once_with("user/avatars/me one.webp", expire=3600)
        self.assertEqual(response.status_code, 302)
        self.assertEqual(response["Location"], SIGNED)
        # Cached for less than the signature lives, so a cached redirect is
        # never followed to an expired address.
        self.assertIn("max-age=3000", response["Cache-Control"])
        self.assertIn("public", response["Cache-Control"])

    def test_refuses_to_climb_out_of_the_bucket(self):
        for path in ("../other-bucket/x.webp", "user/../../x.webp", "user//x.webp"):
            with self.subTest(path=path):
                with self.assertRaises(Http404):
                    self.get(path)


class MediaBucketStorageTests(SimpleTestCase):
    def storage(self):
        return MediaBucketStorage(
            bucket_name="story-media",
            access_key="key-id",
            secret_key="app-key",
            endpoint_url="https://s3.eu-central-003.backblazeb2.com",
            region_name="eu-central-003",
            signature_version="s3v4",
        )

    def test_the_public_address_stays_under_media(self):
        self.assertEqual(self.storage().url("story/body/a b.webp"), "/media/story/body/a%20b.webp")

    def test_a_signed_address_is_made_without_any_network_call(self):
        # Fake credentials and an unreachable endpoint: if producing the
        # address needed Backblaze, this would hang or fail.
        url = self.storage().signed_url("user/avatars/me.webp", expire=3600)
        self.assertIn("user/avatars/me.webp", url)
        self.assertIn("X-Amz-Signature=", url)
        self.assertIn("X-Amz-Expires=3600", url)
        self.assertTrue(url.startswith("https://"))


class SeedMediaDefaultsTests(TestCase):
    """The command goes through the storage API: here that is the temp disk."""

    def run_command(self):
        out = StringIO()
        call_command("seed_media_defaults", stdout=out)
        return out.getvalue()

    def test_stores_the_defaults_once(self):
        first = self.run_command()
        self.assertIn("copied   user/avatars/default.png", first)
        self.assertIn("copied   user/cover/defaultCover.png", first)
        self.assertTrue(default_storage.exists("user/avatars/default.png"))
        self.assertTrue(default_storage.exists("user/cover/defaultCover.png"))

        second = self.run_command()
        self.assertIn("present  user/avatars/default.png", second)
        self.assertNotIn("copied", second)


class HostingRoutesTests(TestCase):
    """With the switches on, the routes exist; the URLconf is reloaded to
    see them and reloaded back afterwards."""

    def setUp(self):
        switches = override_settings(
            LEAN_HOSTING=True,
            MEDIA_S3_BUCKET="story-media",
        )
        switches.enable()
        self.addCleanup(self.restore_urls, switches)
        clear_url_caches()
        importlib.reload(config.urls)

    def restore_urls(self, switches):
        switches.disable()
        clear_url_caches()
        importlib.reload(config.urls)

    def test_healthz_is_routed_and_costs_no_queries(self):
        with self.assertNumQueries(0):
            response = self.client.get("/healthz")
        self.assertEqual(response.status_code, 200)

    def test_media_is_redirected_to_the_bucket(self):
        from unittest import mock

        with mock.patch("config.hosting.default_storage") as storage:
            storage.signed_url.return_value = SIGNED
            response = self.client.get("/media/story/cover/c.webp")
        self.assertEqual(response.status_code, 302)
        self.assertEqual(response["Location"], SIGNED)


class DatabaseUrlTests(SimpleTestCase):
    def test_a_managed_databases_connection_string_is_split_into_its_parts(self):
        parsed = database_from_url(
            "postgresql://owner:p%40ss%2Fword@ep-cool-123.eu-central-1.aws.neon.tech"
            "/neondb?sslmode=require&channel_binding=require"
        )
        self.assertEqual(parsed["NAME"], "neondb")
        self.assertEqual(parsed["USER"], "owner")
        # Percent-escapes in the password are decoded: a "@" or "/" in it is
        # legal only in escaped form inside a URL.
        self.assertEqual(parsed["PASSWORD"], "p@ss/word")
        self.assertEqual(parsed["HOST"], "ep-cool-123.eu-central-1.aws.neon.tech")
        self.assertEqual(parsed["PORT"], "5432")
        self.assertEqual(parsed["OPTIONS"], {"sslmode": "require", "channel_binding": "require"})

    def test_an_explicit_port_and_no_options(self):
        parsed = database_from_url("postgres://u:p@localhost:6543/app")
        self.assertEqual((parsed["PORT"], parsed["OPTIONS"]), ("6543", {}))


class ResendApiBackendTests(SimpleTestCase):
    """The HTTPS e-mail backend; the network call is replaced."""

    def message(self):
        from django.core.mail import EmailMessage

        return EmailMessage(
            subject="Activate your account",
            body="Open this link.",
            from_email="StoryHub <hello@storyhubapp.com>",
            to=["reader@example.com"],
        )

    @override_settings(RESEND_API_KEY="re_test_key")
    def test_posts_the_message_to_resend(self):
        from unittest import mock

        from config.mail import ENDPOINT, ResendApiBackend

        reply = mock.Mock(status_code=200, text="{}")
        with mock.patch("config.mail.requests.post", return_value=reply) as post:
            sent = ResendApiBackend().send_messages([self.message()])
        self.assertEqual(sent, 1)
        args, kwargs = post.call_args
        self.assertEqual(args[0], ENDPOINT)
        self.assertEqual(
            kwargs["json"],
            {
                "from": "StoryHub <hello@storyhubapp.com>",
                "to": ["reader@example.com"],
                "subject": "Activate your account",
                "text": "Open this link.",
            },
        )
        self.assertEqual(kwargs["headers"]["Authorization"], "Bearer re_test_key")
        self.assertEqual(kwargs["timeout"], 10)

    @override_settings(RESEND_API_KEY="re_test_key")
    def test_a_refusal_raises_with_resends_own_explanation(self):
        from unittest import mock

        from config.mail import ResendApiBackend

        reply = mock.Mock(status_code=403, text='{"message":"domain is not verified"}')
        with mock.patch("config.mail.requests.post", return_value=reply):
            with self.assertRaisesMessage(RuntimeError, "domain is not verified"):
                ResendApiBackend().send_messages([self.message()])

    @override_settings(RESEND_API_KEY="re_test_key")
    def test_fail_silently_swallows_the_refusal_and_counts_nothing_sent(self):
        from unittest import mock

        from config.mail import ResendApiBackend

        reply = mock.Mock(status_code=500, text="boom")
        with mock.patch("config.mail.requests.post", return_value=reply):
            sent = ResendApiBackend(fail_silently=True).send_messages([self.message()])
        self.assertEqual(sent, 0)


class OpenerPolicyTests(TestCase):
    def test_pages_keep_their_link_to_popups_so_google_sign_in_can_answer(self):
        # "same-origin" (Django's default) leaves Google's sign-in popup blank.
        response = self.client.get("/api/category/")
        self.assertEqual(response["Cross-Origin-Opener-Policy"], "same-origin-allow-popups")
