import {
  useInfiniteQuery,
  useMutation,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { api } from "@/lib/api";
import type { Comment, PaginatedResponse, Story } from "@/types";

type CommentPages = { pages: PaginatedResponse<Comment>[]; pageParams: unknown[] };

function commentKey(comment: Pick<Comment, "parent">, storySlug: string) {
  return comment.parent ? ["replies", comment.parent] : ["comments", storySlug];
}

function patchComment(
  queryClient: QueryClient,
  key: unknown[],
  id: string,
  patch: Partial<Comment>
) {
  queryClient.setQueryData<CommentPages | undefined>(key, (old) =>
    old
      ? {
          ...old,
          pages: old.pages.map((page) => ({
            ...page,
            results: page.results.map((c) => (c.id === id ? { ...c, ...patch } : c)),
          })),
        }
      : old
  );
}

export function useComments(storySlug: string) {
  return useInfiniteQuery({
    queryKey: ["comments", storySlug],
    queryFn: async ({ pageParam }) => {
      const { data } = await api.get<PaginatedResponse<Comment>>("/api/comments/", {
        params: { story: storySlug, page: pageParam },
      });
      return data;
    },
    initialPageParam: 1,
    getNextPageParam: (lastPage, allPages) => (lastPage.next ? allPages.length + 1 : undefined),
    enabled: Boolean(storySlug),
  });
}

export function useReplies(commentId: string, enabled: boolean) {
  return useInfiniteQuery({
    queryKey: ["replies", commentId],
    queryFn: async ({ pageParam }) => {
      const { data } = await api.get<PaginatedResponse<Comment>>(
        `/api/comments/${commentId}/replies/`,
        { params: { page: pageParam } }
      );
      return data;
    },
    initialPageParam: 1,
    getNextPageParam: (lastPage, allPages) => (lastPage.next ? allPages.length + 1 : undefined),
    enabled,
  });
}

export function useCreateComment(storySlug: string) {
  const queryClient = useQueryClient();
  const { t } = useTranslation();

  return useMutation({
    mutationFn: async ({ content, parent }: { content: string; parent?: string }) => {
      const { data } = await api.post<Comment>(
        "/api/comments/",
        { content, parent },
        { params: { story: storySlug } }
      );
      return data;
    },
    onSuccess: (_data, variables) => {
      if (variables.parent) {
        void queryClient.invalidateQueries({ queryKey: ["replies", variables.parent] });
      }
      void queryClient.invalidateQueries({ queryKey: ["comments", storySlug] });
      queryClient.setQueryData<Story | undefined>(["story", storySlug], (story) =>
        story ? { ...story, comments_count: story.comments_count + 1 } : story
      );
    },
    onError: () => toast.error(t("error.generic")),
  });
}

export function useUpdateComment(storySlug: string) {
  const queryClient = useQueryClient();
  const { t } = useTranslation();

  return useMutation({
    mutationFn: async ({ comment, content }: { comment: Comment; content: string }) => {
      const { data } = await api.patch<Comment>(`/api/comments/${comment.id}/`, { content });
      return data;
    },
    onSuccess: (_data, { comment, content }) => {
      patchComment(queryClient, commentKey(comment, storySlug), comment.id, { content });
    },
    onError: () => toast.error(t("error.generic")),
  });
}

export function useDeleteComment(storySlug: string) {
  const queryClient = useQueryClient();
  const { t } = useTranslation();

  return useMutation({
    mutationFn: async (comment: Comment) => {
      await api.delete(`/api/comments/${comment.id}/`);
    },
    onSuccess: (_data, comment) => {
      void queryClient.invalidateQueries({ queryKey: commentKey(comment, storySlug) });
      queryClient.setQueryData<Story | undefined>(["story", storySlug], (story) =>
        story ? { ...story, comments_count: Math.max(0, story.comments_count - 1) } : story
      );
      toast.success(t("comments.deletedToast"));
    },
    onError: () => toast.error(t("error.generic")),
  });
}

export function useLikeComment(storySlug: string) {
  const queryClient = useQueryClient();
  const { t } = useTranslation();

  return useMutation({
    mutationFn: async (comment: Comment) => {
      const { data } = await api.post<{ liked: boolean; likes_count: number }>("/api/like/", {
        type: "comment",
        object_id: comment.id,
      });
      return data;
    },
    onMutate: (comment) => {
      const key = commentKey(comment, storySlug);
      const previous = { is_liked: comment.is_liked, likes_count: comment.likes_count };
      patchComment(queryClient, key, comment.id, {
        is_liked: !comment.is_liked,
        likes_count: comment.likes_count + (comment.is_liked ? -1 : 1),
      });
      return previous;
    },
    onError: (_error, comment, previous) => {
      if (previous) patchComment(queryClient, commentKey(comment, storySlug), comment.id, previous);
      toast.error(t("error.generic"));
    },
    onSuccess: (data, comment) => {
      patchComment(queryClient, commentKey(comment, storySlug), comment.id, {
        is_liked: data.liked,
        likes_count: data.likes_count,
      });
    },
  });
}
