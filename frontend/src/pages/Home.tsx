import { useNavigate, useSearchParams } from "react-router-dom";
import { Compass, Lock, SearchX, UserPlus, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button, EmptyState, Tab, TabList, Tabs } from "@/components/ui";
import { PageMeta } from "@/components/PageMeta";
import { StoryList } from "@/components/story/StoryList";
import { FeedCompanion } from "@/components/feed/FeedCompanion";
import { useStories } from "@/hooks/useStories";
import { useAuthStore } from "@/store/authStore";
import { feedPath } from "@/lib/paths";
import { useCategorySlugLabel } from "@/lib/categoryLabel";

export function Home() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  // Clearing a filter must land on the feed, and a visitor's bare root is
  // the landing page — so the two go to different addresses.
  const home = feedPath(isAuthenticated);
  const categoryLabel = useCategorySlugLabel();

  const requestedTab = searchParams.get("feed") === "following" ? "following" : "for-you";
  const category = searchParams.get("category") || undefined;
  const tag = searchParams.get("tag") || undefined;
  const search = searchParams.get("search") || undefined;

  // Signed-out visitors can see the tab, but the feed behind it stays gated.
  const gated = requestedTab === "following" && !isAuthenticated;
  const activeTab = gated ? "for-you" : requestedTab;

  const query = useStories(activeTab, { category, tag, search });
  const stories = query.data?.pages.flatMap((page) => page.results) ?? [];

  // The URL carries the category's slug; the reader sees its label.
  const activeFilter = category ? categoryLabel(category) : (tag ?? search);
  const filterLabel = category
    ? t("feed.filteredByCategory")
    : tag
      ? t("feed.filteredByTag")
      : t("feed.filteredBySearch");

  function selectTab(value: string) {
    const params = new URLSearchParams(searchParams);
    if (value === "following") params.set("feed", "following");
    else params.delete("feed");
    setSearchParams(params);
  }

  return (
    /* `@container`, not a viewport breakpoint. The navigation rail collapses
       and expands, so the room available to this page changes without the
       window changing at all — at 1280 with the rail open there is no space
       for a second column, and at 1280 with it closed there is. Asking the
       container how wide it is answers that question correctly for free. */
    <div className="@container mx-auto w-full max-w-[1180px] 2xl:max-w-[1240px]">
      <PageMeta description="Stories worth telling, from writers worth following." />

      <div className="grid gap-10 @min-[1080px]:grid-cols-[minmax(0,1fr)_300px] @min-[1200px]:gap-12 @min-[1200px]:grid-cols-[minmax(0,1fr)_340px]">
        <div className="mx-auto w-full min-w-0 max-w-[680px] xl:max-w-[740px] 2xl:max-w-[820px]">

      <Tabs value={requestedTab} onValueChange={selectTab}>
        <TabList label={t("nav.home")} className="mb-6">
          <Tab value="for-you">{t("feed.forYou")}</Tab>
          <Tab value="following">{t("feed.following")}</Tab>
        </TabList>
      </Tabs>

      {activeFilter && (
        <div className="mb-4 flex items-center gap-2 text-caption text-ink-muted">
          <span>
            {filterLabel}: <span className="font-semibold text-ink">{activeFilter}</span>
          </span>
          <button
            type="button"
            onClick={() => navigate(home)}
            aria-label={t("feed.clearFilter")}
            className="inline-flex size-5 items-center justify-center rounded-full text-ink-muted transition-colors duration-150 hover:bg-surface-subtle hover:text-ink"
          >
            <X size={13} aria-hidden="true" />
          </button>
        </div>
      )}

      {gated ? (
        <EmptyState
          icon={Lock}
          title={t("gate.title")}
          body={t("gate.body")}
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Button shape="pill" onClick={() => navigate("/login")}>
                {t("nav.login")}
              </Button>
              <Button variant="secondary" shape="pill" onClick={() => navigate("/signup")}>
                {t("gate.createAccount")}
              </Button>
            </div>
          }
        />
      ) : (
        <StoryList
          stories={stories}
          isLoading={query.isLoading}
          isFetchingNextPage={query.isFetchingNextPage}
          hasNextPage={query.hasNextPage}
          fetchNextPage={query.fetchNextPage}
          empty={
            activeFilter ? (
              <EmptyState
                icon={SearchX}
                title={t("empty.noResults")}
                body={t("empty.noResultsBody")}
                action={
                  <Button variant="secondary" shape="pill" onClick={() => navigate(home)}>
                    {t("feed.clearFilter")}
                  </Button>
                }
              />
            ) : activeTab === "following" ? (
              <EmptyState
                icon={UserPlus}
                title={t("empty.noFollowing")}
                body={t("empty.noFollowingBody")}
                action={
                  <Button shape="pill" onClick={() => navigate("/explore")}>
                    {t("empty.explore")}
                  </Button>
                }
              />
            ) : (
              <EmptyState
                icon={Compass}
                title={t("empty.noStories")}
                body={t("empty.noStoriesBody")}
              />
            )
          }
        />
      )}
        </div>

        <FeedCompanion stories={stories} className="hidden @min-[1080px]:block" />
      </div>
    </div>
  );
}
