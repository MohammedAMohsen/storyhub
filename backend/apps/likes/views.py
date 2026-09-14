from rest_framework.views import APIView
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import IsAuthenticated
from django.core.exceptions import ValidationError as DjangoValidationError
from django.contrib.contenttypes.models import ContentType
from rest_framework.response import Response
from django.shortcuts import get_object_or_404
from apps.stories.models import Story
from apps.comments.models import Comment
from .serializers import LikeSerializers
from .models import Like


class LikeAPIView(APIView):
    permission_classes = [IsAuthenticated]
    MODEL_MAP = {
        "story": (Story, "slug"),
        "comment": (Comment, "id"),
    }

    def toggle_like(self, model, object_id):
        """Flip the like, in one statement rather than check-then-create.

        The old exists()/create() pair had a window between the two: a
        double-click could get both requests past the check, and the second
        insert then broke the unique constraint and returned a 500.
        get_or_create resolves that collision itself.
        """
        content_type = ContentType.objects.get_for_model(model)
        like, created = Like.objects.get_or_create(
            user=self.request.user,
            content_type=content_type,
            object_id=str(object_id),
        )
        if created:
            return True
        like.delete()
        return False

    def post(self, request):
        serializer = LikeSerializers(data=request.data)
        serializer.is_valid(raise_exception=True)
        model_name = serializer.validated_data["type"]
        lookup_value = serializer.validated_data["object_id"]
        model, lookup_field = self.MODEL_MAP[model_name]
        queryset = model.objects.all()
        if model is Story:
            # Only a story you can read can be liked: a draft by its author,
            # a followers-only story by a follower. Anything else is a 404,
            # so a guessed slug confirms nothing.
            queryset = Story.objects.visible_to(request.user, with_own_unpublished=True)
        else:
            # And a comment is readable exactly when its story is.
            queryset = Comment.objects.filter(
                story__in=Story.objects.visible_to(request.user, with_own_unpublished=True)
            )
        try:
            obj = get_object_or_404(queryset, **{lookup_field: lookup_value})
        except (DjangoValidationError, ValueError):
            # A malformed id never reaches the database: Django rejects it
            # while preparing the query, and neither exception is one DRF
            # renders — so a caller sending "not-a-uuid" got a 500 for their
            # own bad input. It is a bad request, and it says so.
            raise ValidationError({"object_id": "This is not a valid identifier."})
        is_liked = self.toggle_like(model, obj.pk)
        likes_count = obj.likes.count()
        return Response({
            "liked": is_liked,
            "likes_count": likes_count
        })