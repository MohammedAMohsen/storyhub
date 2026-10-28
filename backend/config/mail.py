"""Send e-mail through Resend's HTTPS API instead of SMTP.

Why this exists: a free Render web service may not open outbound connections
on the usual SMTP ports (25, 465, 587), so the SMTP setup that works on the
VPS cannot send a single message there. Resend also accepts the same message
as a plain HTTPS request, which no host blocks, and the same domain, DKIM and
sender address apply — recipients see no difference.

Used only when RESEND_API_KEY is set (settings.py); otherwise the SMTP backend
is untouched. It covers what the site sends: plain-text messages, with an HTML
alternative if one is ever attached.
"""

import requests
from django.conf import settings
from django.core.mail.backends.base import BaseEmailBackend

ENDPOINT = "https://api.resend.com/emails"


class ResendApiBackend(BaseEmailBackend):
    def send_messages(self, email_messages):
        sent = 0
        for message in email_messages:
            try:
                self._send(message)
            except Exception:
                if not self.fail_silently:
                    raise
            else:
                sent += 1
        return sent

    def _send(self, message):
        payload = {
            "from": message.from_email,
            "to": list(message.to),
            "subject": message.subject,
            "text": message.body,
        }
        if message.cc:
            payload["cc"] = list(message.cc)
        if message.bcc:
            payload["bcc"] = list(message.bcc)
        if message.reply_to:
            payload["reply_to"] = list(message.reply_to)
        for content, mimetype in getattr(message, "alternatives", []):
            if mimetype == "text/html":
                payload["html"] = content

        response = requests.post(
            ENDPOINT,
            json=payload,
            headers={
                "Authorization": f"Bearer {settings.RESEND_API_KEY}",
                # Resend's edge refuses requests with no User-Agent at all.
                "User-Agent": "storyhub/1.0",
            },
            # Well under gunicorn's 60 s: with tasks run inline, this wait is
            # inside the visitor's request.
            timeout=10,
        )
        # Raise with Resend's own explanation (an unverified domain, a bad
        # key, a rate limit) in the message, not just "403 Forbidden".
        if response.status_code >= 400:
            raise RuntimeError(f"Resend refused the message ({response.status_code}): {response.text[:300]}")
