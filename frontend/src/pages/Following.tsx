import { useNavigate } from "react-router-dom";
import { Compass, Users } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button, EmptyState, Skeleton, Spinner } from "@/components/ui";
import { PageContainer } from "@/components/PageContainer";
import { PageHeader } from "@/components/PageHeader";
import { PageMeta } from "@/components/PageMeta";
import { UserCard } from "@/components/profile/UserCard";
import { useFollowList } from "@/hooks/useProfile";
import { useInfiniteScroll } from "@/hooks/useInfiniteScroll";

export function Following() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const query = useFollowList("following", undefined, true);
  const users = query.data?.pages.flatMap((page) => page.results ?? []) ?? [];

  const sentinelRef = useInfiniteScroll({
    hasNextPage: query.hasNextPage,
    isFetchingNextPage: query.isFetchingNextPage,
    fetchNextPage: query.fetchNextPage,
  });

  return (
    <PageContainer width="wide">
      <PageMeta title={t("nav.following")} noIndex />
      <PageHeader icon={Users} title={t("nav.following")} />

      {query.isLoading ? (
        <div
          role="status"
          aria-busy="true"
          className="grid grid-cols-1 gap-3 sm:grid-cols-2"
        >
          {[0, 1, 2, 3].map((index) => (
            <Skeleton key={index} className="h-28 rounded-lg" />
          ))}
        </div>
      ) : users.length ? (
        <>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {users.map((user) => (
              <UserCard key={user.username} user={user} />
            ))}
          </div>
          <div ref={sentinelRef} aria-hidden="true" className="h-1" />
          {query.isFetchingNextPage && (
            <div className="flex justify-center py-4 text-ink-muted" role="status">
              <Spinner size={18} />
            </div>
          )}
        </>
      ) : (
        <EmptyState
          icon={Users}
          title={t("empty.noFollowing")}
          body={t("empty.noFollowingBody")}
          action={
            <Button shape="pill" onClick={() => navigate("/explore")}>
              <Compass size={16} aria-hidden="true" />
              {t("empty.explore")}
            </Button>
          }
        />
      )}
    </PageContainer>
  );
}
