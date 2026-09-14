from rest_framework import generics, status as http_status, viewsets
from rest_framework.parsers import FormParser, MultiPartParser
from rest_framework.permissions import IsAuthenticated, AllowAny
from rest_framework.decorators import action
from rest_framework.response import Response
from django_filters.rest_framework import DjangoFilterBackend
from django.db.models import Count, Exists, OuterRef, Value, BooleanField
from django.http import Http404
from rest_framework import filters
from django.core.cache import cache
from apps.bookmarks.models import Bookmark
from apps.likes.models import Like
from apps.follows.models import Follow
from .permissions import IsAuthor
from .models import Story, StoryImage, Category, Tag
from .serializers import (
    StoryWriteSerializer, StorySerializer, StoryImageSerializer,
    CategorySerializer, TagSerializer,
)


class StoryViewSet(viewsets.ModelViewSet):
    queryset = Story.objects.all()
    serializer_class = StoryWriteSerializer
    lookup_field = 'slug'
    lookup_url_kwarg = 'slug'

    filter_backends = [
        filters.SearchFilter,
        DjangoFilterBackend,
        filters.OrderingFilter,
    ]
    # Filtered by slug, not name: the slug is URL-safe and stable, so a shared
    # link keeps working even if a category's label is tidied up later.
    filterset_fields = ['category__slug', 'tags__name']
    ordering_fields = ['created_at']
    search_fields = [
        "^author__username",
        "^author__first_name",
        "^author__last_name",
        "title", "content",
        "category__name",
        "tags__name",
    ]

    def get_permissions(self):
        if self.action in ['list', 'retrieve', 'author_stories']:
            permission_classes = [AllowAny]
        elif self.action in ['create', 'me_stories', 'following_stories', 'liked_stories']:
            permission_classes = [IsAuthenticated]
        else:
            permission_classes = [IsAuthenticated, IsAuthor]
        return [permission() for permission in permission_classes]

    def get_serializer_class(self):
        if self.action in ['list', 'me_stories', 'retrieve', 'author_stories', 'following_stories', 'liked_stories']:
            return StorySerializer
        return super().get_serializer_class()

    def perform_create(self, serializer):
        return serializer.save(author=self.request.user)

    def get_queryset(self):
        if self.request.user.is_authenticated:
            is_liked = Exists(Like.objects.filter(user=self.request.user, story=OuterRef("pk")))
            is_saved = Exists(Bookmark.objects.filter(user=self.request.user, story=OuterRef("pk")))
            is_following = Exists(Follow.objects.filter(follower=self.request.user, following=OuterRef('author')))
        else:
            is_liked = Value(False, output_field=BooleanField())
            is_saved = Value(False, output_field=BooleanField())
            is_following = Value(False, output_field=BooleanField())
        queryset = (
            super()
            .get_queryset()
            .order_by('-created_at')
            .select_related('author__profile', 'category')
            .prefetch_related('tags')
            .annotate(
                comments_count=Count("comments", distinct=True),
                likes_count=Count('likes', distinct=True),
                is_liked = is_liked,
                is_saved = is_saved,
                is_following = is_following,
            )
        )
        # Who may read what is one rule, kept on the queryset (visible_to);
        # the feeds show published stories the reader is allowed to see, and a
        # direct link additionally lets an author at their own drafts.
        user = self.request.user
        if self.action == 'list':
            return queryset.visible_to(user)
        if self.action == 'retrieve':
            return queryset.visible_to(user, with_own_unpublished=True)
        return queryset

    def retrieve(self, request, *args, **kwargs):
        """A followers-only story answers 403 with an invitation, not 404.

        The gate is the feature: someone who arrives by link should learn
        whose followers the story is for and be offered the follow button —
        so the response names the author. Drafts stay a plain 404; that
        nothing exists there is exactly what a guessed slug must be told.
        """
        try:
            return super().retrieve(request, *args, **kwargs)
        except Http404:
            gated = (
                Story.objects.filter(
                    slug=kwargs.get(self.lookup_url_kwarg),
                    status=Story.StatusChoices.PUBLISHED,
                    visibility=Story.VisibilityChoices.FOLLOWERS,
                )
                .select_related('author__profile')
                .first()
            )
            if gated is None:
                raise
            author = gated.author
            avatar = author.profile.avatar
            return Response(
                {
                    'detail': 'followers_only',
                    'author': {
                        'username': author.username,
                        'full_name': author.get_full_name(),
                        'avatar': request.build_absolute_uri(avatar.url) if avatar else None,
                        'is_verified': author.profile.is_identity_verified,
                    },
                },
                status=http_status.HTTP_403_FORBIDDEN,
            )

    def serialize_queryset(self, queryset):
        queryset = self.filter_queryset(queryset)
        page = self.paginate_queryset(queryset)
        if page is not None:
            serializer = self.get_serializer(page, many=True)
            return self.get_paginated_response(serializer.data)
        serializer = self.get_serializer(queryset, many=True)
        return Response(serializer.data)

    @action(detail=False, methods=['GET'], url_path="me")
    def me_stories(self, request):
        queryset = self.get_queryset().filter(author=request.user)
        status = request.query_params.get("status")
        if status:
            queryset = queryset.filter(status=status)
        return self.serialize_queryset(queryset)

    @action(detail=False, methods=['GET'], url_path="liked")
    def liked_stories(self, request):
        queryset = (
            self.get_queryset()
            .visible_to(request.user)
            .filter(likes__user=request.user)
            .order_by('-likes__created_at')
        )
        return self.serialize_queryset(queryset)

    @action(detail=False, methods=['GET'], url_path=r'author/(?P<username>[a-zA-Z0-9_.-]+)')
    def author_stories(self, request, username=None):
        # A writer's page shows their followers-only stories to their followers
        # and to nobody else — visible_to already knows the difference.
        queryset = self.get_queryset().visible_to(request.user).filter(author__username=username)
        return self.serialize_queryset(queryset)

    @action(detail=False, methods=['GET'], url_path='following')
    def following_stories(self, request):
        queryset = (
            self.get_queryset()
            .visible_to(request.user)
            .filter(author__follower_relationships__follower=request.user)
        )
        return self.serialize_queryset(queryset)


class StoryImageUploadView(generics.CreateAPIView):
    """POST an image, get back the URL to put in a story body.

    Deliberately not an action on StoryViewSet: an image is uploaded while the
    story is still being written and may have no story — and hanging it off
    /stories/ would make any story slugged "upload-image" unreachable.
    """

    queryset = StoryImage.objects.all()
    serializer_class = StoryImageSerializer
    permission_classes = [IsAuthenticated]
    parser_classes = [MultiPartParser, FormParser]

    def perform_create(self, serializer):
        serializer.save(author=self.request.user)


class CategoryViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = Category.objects.all()
    serializer_class = CategorySerializer
    permission_classes = [AllowAny]
    pagination_class = None
    
    def list(self, request, *args, **kwargs):
        cached_response = cache.get('categories')
        if cached_response is not None:
            return Response(cached_response)
        response = super().list(request, *args, **kwargs)
        cache.set('categories', response.data, timeout=604800) # timeout: 1 week 
        return response


class TagViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = Tag.objects.all()
    serializer_class = TagSerializer
    permission_classes = [AllowAny]
    pagination_class = None
