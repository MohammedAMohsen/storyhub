import { useQuery } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { api } from "@/lib/api";
import type { Story } from "@/types";

/**
 * The detail view now reuses the shared mutations in useStoryActions, so the
 * like/bookmark/follow logic exists once instead of twice.
 */
export function useStory(slug: string) {
  return useQuery({
    queryKey: ["story", slug],
    queryFn: async () => {
      const { data } = await api.get<Story>(`/api/stories/${slug}/`);
      return data;
    },
    enabled: Boolean(slug),
    // A 403 (followers only) or 404 is an answer, not a hiccup: asking again
    // only delays the gate or the not-found page.
    retry: (count, error) =>
      count < 1 && !(isAxiosError(error) && [403, 404].includes(error.response?.status ?? 0)),
  });
}
