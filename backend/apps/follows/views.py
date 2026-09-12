from django.shortcuts import get_object_or_404
from rest_framework.views import APIView
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.exceptions import ValidationError
from django.db.models import Exists, OuterRef, Subquery, Count, Q
from apps.accounts.models import User
from rest_framework.pagination import PageNumberPagination
from .models import Follow
from .serializers import FollowCreateSerializer, UserFollowSerializer



class FollowAPIView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        relationship = request.query_params.get("show")
        author = request.query_params.get("author")
        if author:
            user = get_object_or_404(User, username=author)
        else:
            user = request.user

        # Both lists are rendered by the same serializer, so both must carry the
        # same annotations. The followers branch used to skip story_count and
        # followers_count — and because those fields are read-only, DRF quietly
        # left them out of the response instead of failing, so one of the two
        # lists silently had fewer keys than the other.
        annotations = {
            "is_following": Exists(
                Follow.objects.filter(follower=request.user, following=OuterRef('pk'))
            ),
            "story_count": Count(
                'stories', distinct=True, filter=Q(stories__status='Published')
            ),
            # A second Count over a join would multiply against the first one.
            # The subquery counts followers on its own and cannot interfere.
            "followers_count": Subquery(
                Follow.objects
                .filter(following=OuterRef('pk'))
                .values('following')
                .annotate(count=Count('pk'))
                .values('count')
            ),
        }

        if relationship == 'followers':
            users = User.objects.filter(following_relationships__following=user)
        elif relationship == 'following':
            users = User.objects.filter(follower_relationships__follower=user)
        else:
            raise ValidationError({"show": "Expected 'followers' or 'following'."})

        users = users.select_related('profile').annotate(**annotations).order_by('-created_at')
        paginator = PageNumberPagination()
        paginator.page_size = 20
        page = paginator.paginate_queryset(users, request)
        # `if page:` — an empty page is a valid page. Falsy, it fell through to
        # the unpaginated branch, so a user with no followers got a bare array
        # while everyone else got {count, next, previous, results}. The response
        # shape must not depend on the data.
        if page is not None:
            serializer = UserFollowSerializer(page, many=True, context={"request": request})
            return paginator.get_paginated_response(serializer.data)
        serializer = UserFollowSerializer(users, many=True, context={"request": request})
        return Response(serializer.data)

    def post(self, request):
        serializer = FollowCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        username = serializer.validated_data['username']
        user = get_object_or_404(User, username=username)
        if user == request.user:
            raise ValidationError({'detail': 'A user cannot follow themselves.'})
        follow, created = Follow.objects.get_or_create(follower=request.user, following=user)
        if created:
            is_following=True
        else:
            follow.delete()
            is_following=False
        return Response({
            'username': user.username,
            'follow': is_following
        })