import { useMutation, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { api } from "@/lib/api";
import type { Story } from "@/types";
import { patchAuthorStoriesEverywhere, patchStoryEverywhere } from "@/lib/storyCache";

/**
 * Only caches that can hold a story are paused during an optimistic write.
 * v1 called cancelQueries() with no filter, aborting every request in flight
 * — including notifications and profile data — on every single like.
 */
const STORY_QUERY_KEYS = new Set([
  "stories",
  "story",
  "bookmarks",
  "my-stories",
  "author-stories",
  "liked-stories",
]);

function pauseStoryQueries(queryClient: QueryClient) {
  return queryClient.cancelQueries({
    predicate: (query) => STORY_QUERY_KEYS.has(String(query.queryKey[0])),
  });
}

export function useLikeStory() {
  const queryClient = useQueryClient();
  const { t } = useTranslation();

  return useMutation({
    mutationFn: async (story: Story) => {
      const { data } = await api.post<{ liked: boolean; likes_count: number }>("/api/like/", {
        type: "story",
        object_id: story.slug,
      });
      return data;
    },
    onMutate: async (story) => {
      await pauseStoryQueries(queryClient);
      const previous = { is_liked: story.is_liked, likes_count: story.likes_count };
      patchStoryEverywhere(queryClient, story.slug, {
        is_liked: !story.is_liked,
        likes_count: story.likes_count + (story.is_liked ? -1 : 1),
      });
      return previous;
    },
    // The rollback v1 documented but never implemented.
    onError: (_error, story, previous) => {
      if (previous) patchStoryEverywhere(queryClient, story.slug, previous);
      toast.error(t("error.generic"));
    },
    onSuccess: (data, story) => {
      patchStoryEverywhere(queryClient, story.slug, {
        is_liked: data.liked,
        likes_count: data.likes_count,
      });
    },
  });
}

export function useBookmarkStory() {
  const queryClient = useQueryClient();
  const { t } = useTranslation();

  return useMutation({
    mutationFn: async (story: Story) => {
      const { data } = await api.post<{ saved: boolean }>("/api/bookmarks/", {
        story_slug: story.slug,
      });
      return data;
    },
    onMutate: async (story) => {
      await pauseStoryQueries(queryClient);
      const previous = { is_saved: story.is_saved };
      patchStoryEverywhere(queryClient, story.slug, { is_saved: !story.is_saved });
      return previous;
    },
    onError: (_error, story, previous) => {
      if (previous) patchStoryEverywhere(queryClient, story.slug, previous);
      toast.error(t("error.generic"));
    },
    onSuccess: (data, story) => {
      patchStoryEverywhere(queryClient, story.slug, { is_saved: data.saved });
      toast.success(data.saved ? t("story.savedToast") : t("story.unsavedToast"));
      if (!data.saved) {
        // Drop it from the saved list immediately rather than waiting for a refetch.
        queryClient.setQueriesData<{ pages: { results: { story: Story }[] }[] } | undefined>(
          { queryKey: ["bookmarks"] },
          (old) =>
            old
              ? {
                  ...old,
                  pages: old.pages.map((page) => ({
                    ...page,
                    results: page.results.filter((entry) => entry.story.slug !== story.slug),
                  })),
                }
              : old
        );
      }
    },
  });
}

export function useFollowUser() {
  const queryClient = useQueryClient();
  const { t } = useTranslation();

  return useMutation({
    mutationFn: async ({ username }: { username: string; isFollowing: boolean }) => {
      const { data } = await api.post<{ username: string; follow: boolean }>("/api/follows/", {
        username,
      });
      return data;
    },
    onMutate: async ({ username, isFollowing }) => {
      await pauseStoryQueries(queryClient);
      patchAuthorStoriesEverywhere(queryClient, username, { is_following: !isFollowing });
      return { isFollowing };
    },
    onError: (_error, { username }, previous) => {
      if (previous) {
        patchAuthorStoriesEverywhere(queryClient, username, {
          is_following: previous.isFollowing,
        });
      }
      toast.error(t("error.generic"));
    },
    onSuccess: (data) => {
      patchAuthorStoriesEverywhere(queryClient, data.username, { is_following: data.follow });
      // The follow lists and the profile counters live outside the story caches.
      void queryClient.invalidateQueries({ queryKey: ["follow-list"] });
      void queryClient.invalidateQueries({ queryKey: ["profile"] });
      void queryClient.invalidateQueries({ queryKey: ["profile-me"] });
      // Following someone changes what you may read: their followers-only
      // stories join your feed, and a gated story page opens.
      void queryClient.invalidateQueries({ queryKey: ["stories"] });
      void queryClient.invalidateQueries({ queryKey: ["story"] });
    },
  });
}

export function useArchiveStory() {
  const queryClient = useQueryClient();
  const { t } = useTranslation();

  return useMutation({
    mutationFn: async (slug: string) => {
      const { data } = await api.patch(`/api/stories/${slug}/`, { status: "Archived" });
      return data;
    },
    onSuccess: (_data, slug) => {
      patchStoryEverywhere(queryClient, slug, { status: "Archived" });
      void queryClient.invalidateQueries({ queryKey: ["stories"] });
      void queryClient.invalidateQueries({ queryKey: ["my-stories"] });
      toast.success(t("story.archivedToast"));
    },
    onError: () => toast.error(t("error.generic")),
  });
}

export function useDeleteStory() {
  const queryClient = useQueryClient();
  const { t } = useTranslation();

  return useMutation({
    mutationFn: async (slug: string) => {
      await api.delete(`/api/stories/${slug}/`);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["stories"] });
      void queryClient.invalidateQueries({ queryKey: ["my-stories"] });
      toast.success(t("story.deletedToast"));
    },
    onError: () => toast.error(t("error.generic")),
  });
}
