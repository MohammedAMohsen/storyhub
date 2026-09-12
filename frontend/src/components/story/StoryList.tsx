import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { useInfiniteScroll } from "@/hooks/useInfiniteScroll";
import { Spinner } from "@/components/ui";
import { StoryCard } from "./StoryCard";
import { StoryCardSkeleton } from "./StoryCardSkeleton";
import type { Story } from "@/types";

interface StoryListProps {
  stories: Story[];
  isLoading: boolean;
  isFetchingNextPage: boolean;
  hasNextPage?: boolean;
  fetchNextPage: () => unknown;
  /** Rendered when the list is genuinely empty, not merely loading. */
  empty: ReactNode;
  showStatus?: boolean;
  skeletonCount?: number;
}

/**
 * Every feed in v1 re-implemented the same four states — loading, empty, list,
 * loading-more — slightly differently. They share one implementation now.
 */
export function StoryList({
  stories,
  isLoading,
  isFetchingNextPage,
  hasNextPage,
  fetchNextPage,
  empty,
  showStatus,
  skeletonCount = 4,
}: StoryListProps) {
  const { t } = useTranslation();
  const sentinelRef = useInfiniteScroll({ hasNextPage, isFetchingNextPage, fetchNextPage });

  if (isLoading) {
    return (
      <div
        role="status"
        aria-busy="true"
        aria-label={t("common.loading")}
        className="flex flex-col gap-4"
      >
        {Array.from({ length: skeletonCount }, (_, index) => (
          <StoryCardSkeleton key={index} />
        ))}
      </div>
    );
  }

  if (!stories.length) return <>{empty}</>;

  return (
    <div className="flex flex-col gap-4">
      {stories.map((story) => (
        <StoryCard key={story.slug} story={story} showStatus={showStatus} />
      ))}

      <div ref={sentinelRef} aria-hidden="true" className="h-1" />

      {isFetchingNextPage && (
        <div className="flex justify-center py-4 text-ink-muted" role="status">
          <Spinner size={18} />
          <span className="sr-only">{t("common.loading")}</span>
        </div>
      )}
    </div>
  );
}
