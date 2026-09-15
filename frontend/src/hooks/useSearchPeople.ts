import { useInfiniteQuery } from "@tanstack/react-query";
import { api } from "../lib/api";
import type { FollowUser, PaginatedResponse, PublicProfile } from "../types";

/** The people search needs at least this much; the API answers nothing below it. */
export const PEOPLE_SEARCH_MIN = 2;

/** GET /api/profile/?search= — the public profile shape, reduced to what a
 *  people card draws. Not fetched at all for a term too short to search. */
export function useSearchPeople(query: string) {
  const term = query.trim();
  return useInfiniteQuery({
    queryKey: ["people", term],
    enabled: term.length >= PEOPLE_SEARCH_MIN,
    queryFn: async ({ pageParam }) => {
      const { data } = await api.get<PaginatedResponse<PublicProfile>>("/api/profile/", {
        params: { search: term, page: pageParam },
      });
      return {
        ...data,
        results: data.results.map(
          (profile): FollowUser => ({
            username: profile.username,
            full_name: profile.full_name,
            is_verified: profile.is_identity_verified,
            avatar: profile.avatar,
            is_following: profile.is_following,
            // No bio on a search card: some have one and some do not, and a
            // list where cards differ in height for that reason reads unevenly.
            story_count: profile.story_count,
            followers_count: profile.followers_count,
          })
        ),
      };
    },
    initialPageParam: 1,
    getNextPageParam: (lastPage, allPages) => (lastPage.next ? allPages.length + 1 : undefined),
  });
}
