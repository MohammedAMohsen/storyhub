from rest_framework import serializers
import re


RESERVED_USERNAMES = {
    # roles
    "admin", "administrator", "root", "superuser", "system", "support",
    # every top-level path the site or the server owns — a profile at
    # /<username> must never shadow one of these
    "api", "auth", "static", "media", "assets",
    "stories", "story", "explore", "help", "privacy", "login", "signup", "search",
    "write", "settings", "profile", "saved", "following", "notifications",
    "activate",
}

USERNAME_PATTERN = re.compile(r"^[a-zA-Z\u0621-\u064A][a-zA-Z0-9\u0621-\u064A_]*[a-zA-Z0-9\u0621-\u064A]$")


BLOCKED_EMAIL_DOMAINS = {
    "mailinator.com",
    "10minutemail.com",
    "tempmail.com",
}


def validate_name(value):
    pattern = r"^[a-zA-Z\u0621-\u064A]+(?:[ '\-][a-zA-Z\u0621-\u064A]+)?$"
    if len(value) < 3:
        raise serializers.ValidationError("The name must be at least 3 letters long.")
    if not re.match(pattern, value):
        raise serializers.ValidationError("Real letters only at min, with one separator (space, - or ') at most.")
    return value



def validate_username(value):
    if not (3 <= len(value) <= 20):
        raise serializers.ValidationError("Username must be between 3 and 20 characters.")
    if not re.match(r"^[a-zA-Z\u0621-\u064A]", value):
        raise serializers.ValidationError("Username must start with a letter (Arabic or English).")
    if not re.match(r"^[a-zA-Z0-9\u0621-\u064A_]+$", value):
        raise serializers.ValidationError("Username can only contain letters (Arabic/English), numbers, and underscores (_).")
    if "__" in value:
        raise serializers.ValidationError("Username cannot contain consecutive underscores (__).")
    if value.endswith("_"):
        raise serializers.ValidationError("Username cannot end with an underscore (_).")
    if value.lower() in RESERVED_USERNAMES:
        raise serializers.ValidationError("This username is reserved.")
    return value.lower()

def validate_email(value):
    domain = value.split("@")[-1].lower()
    if domain in BLOCKED_EMAIL_DOMAINS:
        raise serializers.ValidationError("Temporary email addresses are not allowed.")
    return value.lower()