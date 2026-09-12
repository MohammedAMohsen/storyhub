from google.oauth2 import id_token
from google.auth.transport import requests as google_requests
from django.conf import settings
from rest_framework import serializers
from .models import User
from .services import create_user_with_unique_username


def verify_google_token(token):
    try:
        payload = id_token.verify_oauth2_token(
            token,
            google_requests.Request(),
            settings.GOOGLE_CLIENT_ID,
        )
    except ValueError:
        raise serializers.ValidationError("Invalid or expired Google token.")

    if not payload.get("email_verified"):
        raise serializers.ValidationError("This Google email is not verified.")

    return payload


def get_or_create_user_from_google(payload):
    email = payload["email"]
    try:
        return User.objects.get(email=email)
    except User.DoesNotExist:
        user = create_user_with_unique_username(
            email,
            first_name=payload.get("given_name", ""),
            last_name=payload.get("family_name", ""),
            is_active=True,
        )
        user.set_unusable_password()
        user.save(update_fields=["password"])
        return user