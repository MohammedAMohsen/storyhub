from django.test import TestCase


class OpenerPolicyTests(TestCase):
    def test_pages_keep_their_link_to_popups_so_google_sign_in_can_answer(self):
        # "same-origin" (Django's default) leaves Google's sign-in popup blank.
        response = self.client.get("/api/category/")
        self.assertEqual(response["Cross-Origin-Opener-Policy"], "same-origin-allow-popups")
