from rest_framework.response import Response
from rest_framework.decorators import action
from rest_framework.exceptions import AuthenticationFailed
from rest_framework import viewsets
from rest_framework.views import APIView
from rest_framework import filters
from apps.follows.models import Follow
from django.db.models import Count, Exists, OuterRef, Value, BooleanField, Q
from rest_framework.permissions import IsAuthenticated, AllowAny
from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.throttling import ScopedRateThrottle
from djoser.views import UserViewSet
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.views import TokenObtainPairView
from .google_auth import verify_google_token, get_or_create_user_from_google
from .services import change_user_email, confirm_user_email
from .models import Profile
from .serializers import (
    ChangeEmailSerializer,
    LoginSerializer,
    ConfirmEmailChangeSerializer,
    LogoutSerializer,
    PrivateProfileSerializer,
    PublicProfileSerializer,
    GoogleAuthSerializer,
    SetNewPasswordSerializer,
)


class CustomUserViewSet(UserViewSet):
    # Djoser inherits these three onto this viewset. Every one of them is
    # reachable without signing in and every one of them sends an email, so
    # under the generous anonymous rate a stranger could aim 120 messages a
    # minute at any address on the site — from our own mail account. They get
    # the same tight budget as signing in.
    MAIL_SENDING_ACTIONS = frozenset({
        "resend_activation",
        "reset_password",
        "reset_username",
    })

    def get_throttles(self):
        if self.action in self.MAIL_SENDING_ACTIONS:
            self.throttle_scope = "auth"
            return [ScopedRateThrottle()]
        return super().get_throttles()

    @action(detail=False, methods=["POST"], url_path="change-email")
    def change_email(self, request):
        serializer = ChangeEmailSerializer(data=request.data, context={'request': request})
        serializer.is_valid(raise_exception=True)
        change_user_email(request.user, serializer.validated_data['email'])
        # `{"text"}` is a set, not a dict — it rendered as ["text"], an array,
        # while every other endpoint answers with an object.
        return Response({"detail": "Verification email will be sent to your new email address."})

    @action(detail=False, methods=["POST"], authentication_classes=[], permission_classes=[], url_path="confirm-email-change")
    def confirm_email_change(self, request):
        serializer = ConfirmEmailChangeSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        confirm_user_email(serializer.validated_data['user'])
        return Response(
            {
                "message":
                "Email changed successfully. Please login again."
            }
        ) 

    @action(detail=False, methods=["POST"], url_path="set-new-password", url_name="set-new-password")
    def set_new_password(self, request):
        if request.user.has_usable_password():
            return Response(
                {"detail": "Password is already set. Use change password instead."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        serializer = SetNewPasswordSerializer(data=request.data, context={'request': request})
        serializer.is_valid(raise_exception=True)
        request.user.set_password(serializer.validated_data['new_password'])
        request.user.save(update_fields=['password'])
        return Response(
            {"detail": "Password has been set successfully."}
        )

    @action(detail=False, methods=["POST"], url_path="logout")
    def logout(self, request):
        serializer = LogoutSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(
            {
                "message":
                "Successfully logged out."
            },
            status=status.HTTP_205_RESET_CONTENT
        )


class ProfileViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = Profile.objects.select_related('user')
    serializer_class = PublicProfileSerializer
    lookup_field = 'username'

    def get_queryset(self):
        if self.request.user.is_authenticated:
            is_following = Exists(Follow.objects.filter(follower=self.request.user, following=OuterRef('user')))
        else:
            is_following = Value(False, output_field=BooleanField())
        return (super()
            .get_queryset().filter(user__is_active=True)
            .annotate(
                followers_count=Count("user__follower_relationships", distinct=True),
                following_count=Count('user__following_relationships', distinct=True),
                story_count=Count('user__stories', distinct=True, filter=Q(user__stories__status='Published'),),
                is_following=is_following
            )
            # Paging needs a fixed order; the most-followed first is also the
            # most useful order for a search.
            .order_by('-followers_count', 'user__username')
        )

    def get_object(self):
        return get_object_or_404(self.get_queryset(), user__username=self.kwargs['username'])

    def get_permissions(self):
        if self.action == 'me':
            permission_classes = [IsAuthenticated]
        else:
            permission_classes = [AllowAny]
        return [permission() for permission in permission_classes]

    filter_backends = [filters.SearchFilter,]
    search_fields = ["^user__username", "^user__first_name", "^user__last_name",]

    # The list is a people search, not a directory. Without a term of at
    # least two characters it answers with nothing: a public endpoint that
    # pages through every account is an enumeration tool, not a feature.
    SEARCH_MIN_LENGTH = 2

    def list(self, request, *args, **kwargs):
        term = request.query_params.get("search", "").strip()
        if len(term) < self.SEARCH_MIN_LENGTH:
            # The same shape a real page has, so the client needs no special case.
            return Response({"count": 0, "next": None, "previous": None, "results": []})
        return super().list(request, *args, **kwargs)

    @action(detail=False, methods=['GET','PUT','PATCH'], url_path="me")
    def me(self, request):
        queryset = (
            Profile.objects
            .filter(user=request.user)
            .annotate(
                followers_count=Count("user__follower_relationships", distinct=True),
                following_count=Count('user__following_relationships', distinct=True),
                story_count=Count('user__stories', distinct=True),
            ).first()
        )
        # Without the request in context, DRF's ImageField cannot build an
        # absolute URL — so this endpoint was answering with /media/... while
        # the public profile answered with a full URL for the same picture.
        context = {'request': request}
        if request.method == 'GET':
            serializer = PrivateProfileSerializer(queryset, context=context)
            return Response(serializer.data)
        is_partial = request.method == 'PATCH'
        serializer = PrivateProfileSerializer(
            queryset, data=request.data, partial=is_partial, context=context
        )
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)


class ThrottledTokenObtainPairView(TokenObtainPairView):
    """SimpleJWT's login view, with a budget.

    This is the one endpoint where an attacker learns something by guessing, so
    it gets the tight `auth` scope instead of the default anonymous rate.
    """

    throttle_scope = 'auth'
    serializer_class = LoginSerializer


class GoogleAuthAPIView(APIView):
    permission_classes = [AllowAny]
    # Same reasoning as the login view: a Google token is a credential.
    throttle_scope = 'auth'
    def post(self, request):
        serializer = GoogleAuthSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        payload = verify_google_token(serializer.validated_data['token'])
        user = get_or_create_user_from_google(payload)
        if not user.is_active:
            raise AuthenticationFailed("No active account found with the given credentials")
        refresh = RefreshToken.for_user(user)
        return Response({
            'refresh': str(refresh),
            'access': str(refresh.access_token),
        })