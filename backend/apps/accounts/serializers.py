import binascii

from django.core.exceptions import ValidationError as DjangoValidationError
from djoser.serializers import UserCreatePasswordRetypeSerializer, UserSerializer
from django.utils.http import urlsafe_base64_decode
from django.utils.encoding import force_str
from rest_framework_simplejwt.tokens import RefreshToken
from django.contrib.auth.tokens import PasswordResetTokenGenerator
from django.contrib.auth.password_validation import validate_password
from rest_framework import serializers, status
from rest_framework.exceptions import APIException, AuthenticationFailed
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer
from .models import User, Profile
from .services import username_candidates
from .validators import validate_username, validate_email, validate_avatar_cover, validate_name
from .validators.image import _check, shrink, AVATAR_MAX_SIDE



class CustomUserCreateSerializer(UserCreatePasswordRetypeSerializer):
    class Meta(UserCreatePasswordRetypeSerializer.Meta):
        model = User
        fields = ('first_name', 'last_name', 'email', "password")

    def validate_first_name(self, value):
        return validate_name(value)

    def validate_last_name(self, value):
        return validate_name(value)

    def validate_email(self, value):
        return validate_email(value)

    def perform_create(self, validated_data):
        # Djoser calls this from its own create(); the retry on collision lives
        # in `services.username_candidates`, shared with the Google sign-in path
        # so the two cannot drift apart again.
        for candidate in username_candidates(validated_data['email']):
            if not User.objects.filter(username=candidate).exists():
                validated_data['username'] = candidate
                break
        return super().perform_create(validated_data)


class CustomUserSerializer(UserSerializer):
    full_name = serializers.CharField(source='get_full_name')
    avatar = serializers.ImageField(source='profile.avatar')
    has_usable_password = serializers.SerializerMethodField() 
    class Meta(UserSerializer.Meta):
        model = User
        fields = ('id', 'first_name', 'last_name', 'full_name', 'avatar', 'username', 'email', 'date_joined', 'has_usable_password')
        extra_kwargs = {
            'date_joined': {'read_only': True}
        }

    def get_has_usable_password(self, obj):
        return obj.has_usable_password()

    def validate_first_name(self, value):
        return validate_name(value)

    def validate_last_name(self, value):
        return validate_name(value)
    
    def validate_username(self, value):
        return validate_username(value)


class ChangeEmailSerializer(serializers.Serializer):
    email = serializers.EmailField()
    def validate_email(self, value):
        value = validate_email(value)
        user = self.context["request"].user
        if value == user.email:
            raise serializers.ValidationError("This is already your current email.")
        if (
            User.objects.filter(email=value).exclude(pk=user.pk).exists() or
            User.objects.filter(pending_email=value).exclude(pk=user.pk).exists()
        ):
            raise serializers.ValidationError("This email is already in use.")
        return value.lower()


class ConfirmEmailChangeSerializer(serializers.Serializer):
    uid = serializers.CharField()
    token = serializers.CharField()
    default_error_messages = {
        "invalid_link": "Invalid or expired confirmation link.",
        "no_pending_email": "No pending email change request found.",
        "user_not_found": "Invalid confirmation link.",
    }
    def validate(self, attrs):
        # A hand-typed or truncated link makes urlsafe_base64_decode raise
        # binascii.Error, and a decoded value that is not a number makes the
        # pk lookup raise ValueError. Both used to escape as a 500; a bad link
        # is a client error, not a server one.
        try:
            uid = force_str(urlsafe_base64_decode(attrs["uid"]))
            user = User.objects.get(pk=uid)
        except (User.DoesNotExist, ValueError, TypeError, DjangoValidationError, binascii.Error):
            self.fail("user_not_found")
        if not PasswordResetTokenGenerator().check_token(user, attrs['token']):
            self.fail("invalid_link")
        if not user.pending_email:
            self.fail("no_pending_email")
        attrs['user'] = user
        return attrs


class LogoutSerializer(serializers.Serializer):
    refresh = serializers.CharField()
    def save(self, **kwargs):
        try:
            token = RefreshToken(self.validated_data['refresh'])
            token.blacklist()
        except Exception:
            raise serializers.ValidationError("Invalid token")


class PrivateProfileSerializer(serializers.ModelSerializer):
    followers_count = serializers.IntegerField(read_only=True)
    following_count = serializers.IntegerField(read_only=True)
    story_count = serializers.IntegerField(read_only=True)

    # Removing a picture is a different request from not sending one, and an
    # ImageField cannot express it: `null` is rejected outright, and multipart
    # has no way to carry one. So the intent travels as its own flag, which
    # reads the same whether the request is JSON or a file upload.
    clear_avatar = serializers.BooleanField(write_only=True, required=False, default=False)
    clear_cover = serializers.BooleanField(write_only=True, required=False, default=False)

    class Meta:
        model = Profile
        fields = (
            'avatar','cover','bio', 'birth_date','location',
            'website', 'github', 'linkedin','is_identity_verified',
            'followers_count', 'following_count', 'story_count',
            'clear_avatar', 'clear_cover',
        )
        extra_kwargs = {
            'is_identity_verified': {'read_only': True}
        }
    def validate_avatar(self, value):
        _check(value, "Avatar")
        return shrink(value, AVATAR_MAX_SIDE)

    def validate_cover(self, value):
        return validate_avatar_cover(value)

    def update(self, instance, validated_data):
        """Clearing means *back to the default picture*, not to nothing.

        Emptying the field would leave the profile with no image at all and
        push the problem to every template and component that renders one.
        Writing the field's own default back keeps a single rule in the system:
        a profile always has a picture. django-cleanup deletes the file being
        replaced, and refuses to delete a field's default — so the upload goes
        and the shared default survives.
        """
        for field, flag in (("avatar", "clear_avatar"), ("cover", "clear_cover")):
            if validated_data.pop(flag, False) and field not in validated_data:
                validated_data[field] = Profile._meta.get_field(field).default
        return super().update(instance, validated_data)


class PublicProfileSerializer(serializers.ModelSerializer):
    username = serializers.CharField(source='user.username')
    full_name = serializers.CharField(source='user.get_full_name')
    followers_count = serializers.IntegerField(read_only=True)
    following_count = serializers.IntegerField(read_only=True)
    is_following = serializers.BooleanField(read_only=True)
    story_count = serializers.IntegerField(read_only=True)
    class Meta:
        model = Profile
        fields = (
            'username', 'full_name', 'avatar', 'cover','bio',
            'website', 'github', 'linkedin','is_identity_verified',
            'followers_count', 'following_count', 'is_following','story_count'
        )


class GoogleAuthSerializer(serializers.Serializer):
    token = serializers.CharField()


class SetNewPasswordSerializer(serializers.Serializer):
    new_password = serializers.CharField(write_only=True, min_length=8)

    def validate_new_password(self, value):
        user = self.context['request'].user
        validate_password(value, user=user)
        return value


class AccountInactive(APIException):
    """The credentials were right; the account has not been activated.

    403 rather than 401: 401 means "I do not know who you are", and by this
    point we do. The code travels in the body because the interface has to
    branch on it — a detail string is for a person to read, not for software
    to match on.
    """

    status_code = status.HTTP_403_FORBIDDEN
    default_detail = "This account has not been activated yet."
    default_code = "account_inactive"

    def __init__(self):
        super().__init__({"detail": self.default_detail, "code": self.default_code})


class LoginSerializer(TokenObtainPairSerializer):
    """Signing in, with one failure separated from the rest.

    Until now three different problems produced one identical 401: unknown
    email, wrong password, and a correct password on an unactivated account.
    Treating the third like the first two is what left a real owner with no way
    forward — they know their password, and we answered "no such account".

    Telling them apart is not account enumeration. Enumeration is disclosing
    who has an account to someone who has not proved they own it; whoever
    reaches this branch has just supplied the right password. It is what
    GitHub, Discord and Google all do: authenticate first, then report state.
    Two things keep it safe — the disclosure happens only *after* the password
    check, and this endpoint is capped at ten attempts a minute, so it cannot
    be used as a fast oracle even with a leaked password list.

    `AllowAllUsersModelBackend` in settings is what makes it possible: it
    verifies the password and hands back the user even when inactive, leaving
    SimpleJWT's own rule to do the rejecting — so `self.user` is already set
    when it does, and no second password check is needed.
    """

    def validate(self, attrs):
        try:
            return super().validate(attrs)
        except AuthenticationFailed:
            user = getattr(self, "user", None)
            if user is not None and not user.is_active:
                raise AccountInactive() from None
            raise
