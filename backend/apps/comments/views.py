from rest_framework import viewsets
from rest_framework.permissions import IsAuthenticated, AllowAny
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.exceptions import ValidationError
from django.shortcuts import get_object_or_404
from django.db.models import BooleanField, Count, Exists, OuterRef, Value
from apps.likes.models import Like
from .permissions import IsOwner
from .models import Story, Comment
from .serializers import CommentWriteSerializer, CommentSerializer



class CommentViewSet(viewsets.ModelViewSet):
    queryset = Comment.objects.all()
    serializer_class = CommentWriteSerializer

    @property
    def get_story_slug(self):
        return self.request.query_params.get("story")

    def base_queryset(self):
        """Every read of a comment carries its counters, computed by the database.

        `likes_count` and `is_liked` used to be SerializerMethodFields, which
        cost two extra queries per comment on every page. They are annotations
        now that the project runs on PostgreSQL, which casts the generic
        `object_id` to the comment's UUID for the join.

        Both counts need `distinct=True`: `replies` and `likes` are two
        multi-valued joins on the same row, so without it each reply is counted
        once per like (a comment with 2 replies and 3 likes reported 6).
        """
        if self.request.user.is_authenticated:
            is_liked = Exists(
                Like.objects.filter(user=self.request.user, comment=OuterRef("pk"))
            )
        else:
            # Comments are readable by anyone, and `Exists` has no user to
            # compare against for a guest.
            is_liked = Value(False, output_field=BooleanField())
        return (
            super()
            .get_queryset()
            .select_related("user__profile")
            .annotate(
                replies_count=Count("replies", distinct=True),
                likes_count=Count("likes", distinct=True),
                is_liked=is_liked,
            )
            .order_by("-created_at")
        )

    def get_queryset(self):
        story_slug = self.get_story_slug
        queryset = self.base_queryset()
        if not story_slug and self.action == 'list':
            raise ValidationError(detail="Story parameter is required.")
        # Reading a thread is reading the story: a followers-only story's
        # comments are for the same readers. Editing or deleting your own
        # comment needs no such check — IsOwner covers it.
        if self.action in ('list', 'retrieve', 'replies'):
            queryset = queryset.filter(
                story__in=Story.objects.visible_to(self.request.user, with_own_unpublished=True)
            )
        if self.action == 'list':
            return queryset.filter(story__slug=story_slug, parent__isnull=True)
        return queryset

    def get_serializer_class(self):
        if self.action in ["list", "retrieve", 'replies']:
            return CommentSerializer
        return super().get_serializer_class()

    def get_serializer_context(self):
        context = super().get_serializer_context()
        story_slug = self.get_story_slug
        if story_slug:
            context['story'] = get_object_or_404(Story, slug=story_slug)
        return context

    def perform_create(self, serializer):
        story = get_object_or_404(Story.objects.visible_to(self.request.user), slug=self.get_story_slug)
        return serializer.save(user=self.request.user, story=story)

    def get_permissions(self):
        if self.action in ['list', 'retrieve', 'replies']:
            permission_classes = [AllowAny]
        elif self.action in ['create']:
            permission_classes = [IsAuthenticated]
        else:
            permission_classes = [IsAuthenticated, IsOwner]
        return [permission() for permission in permission_classes]

    @action(detail=True, methods=['GET'], url_path='replies')
    def replies(self, request, pk=None):
        comment = self.get_object()
        # `comment.replies.all()` starts a fresh queryset and loses the
        # select_related and the replies_count annotation. `replies_count` is
        # read-only, so DRF answered by dropping the field instead of raising —
        # the same serializer was emitting two different shapes.
        # Replies also read oldest-first: a thread is a conversation.
        replies = self.get_queryset().filter(parent=comment).order_by('created_at')
        page = self.paginate_queryset(replies)
        if page is not None:
            serializer = self.get_serializer(page, many=True)
            return self.get_paginated_response(serializer.data)
        serializer = self.get_serializer(replies, many=True)
        return Response(serializer.data)

