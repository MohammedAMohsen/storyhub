import { useMemo } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Search as SearchIcon, SearchX, UserSearch } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button, EmptyState, Spinner, Tab, TabList, Tabs } from "@/components/ui";
import { PageContainer } from "@/components/PageContainer";
import { PageHeader } from "@/components/PageHeader";
import { PageMeta } from "@/components/PageMeta";
import { StoryList } from "@/components/story/StoryList";
import { UserCard } from "@/components/profile/UserCard";
import { useStories } from "@/hooks/useStories";
import { PEOPLE_SEARCH_MIN, useSearchPeople } from "@/hooks/useSearchPeople";

type Scope = "stories" | "people";

/**
 * One search box, two answers. Stories match on title, body, tags, category
 * and author; people match on username and name. The scope lives in the URL
 * (`?q=…&tab=people`) so a result page can be shared and comes back the
 * same from the browser's history.
 */
export function Search() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const query = (params.get("q") ?? "").trim();
  const scope: Scope = params.get("tab") === "people" ? "people" : "stories";

  const stories = useStories("for-you", { search: query || undefined });
  const people = useSearchPeople(query);

  const storyItems = useMemo(
    () => stories.data?.pages.flatMap((page) => page.results) ?? [],
    [stories.data]
  );
  const peopleItems = useMemo(
    () => people.data?.pages.flatMap((page) => page.results) ?? [],
    [people.data]
  );
  const storyCount = stories.data?.pages[0]?.count;
  const peopleCount = people.data?.pages[0]?.count;

  function selectScope(value: string) {
    const next = new URLSearchParams(params);
    if (value === "people") next.set("tab", "people");
    else next.delete("tab");
    setParams(next, { replace: true });
  }

  const withCount = (label: string, count?: number) =>
    count === undefined ? label : `${label} (${count})`;

  return (
    <PageContainer>
      <PageMeta title={query ? t("search.resultsFor", { query }) : t("search.title")} noIndex />
      <PageHeader icon={SearchIcon} title={t("search.title")} />

      {!query ? (
        <EmptyState icon={SearchIcon} title={t("search.prompt")} body={t("search.promptBody")} />
      ) : (
        <>
          <p className="-mt-3 mb-5 text-body-sm text-ink-muted">
            {t("search.resultsFor", { query })}
          </p>

          <Tabs value={scope} onValueChange={selectScope}>
            <TabList label={t("search.title")} className="mb-6">
              <Tab value="stories">{withCount(t("search.stories"), storyCount)}</Tab>
              <Tab value="people">{withCount(t("search.people"), peopleCount)}</Tab>
            </TabList>
          </Tabs>

          {scope === "stories" ? (
            <StoryList
              stories={storyItems}
              isLoading={stories.isLoading}
              isFetchingNextPage={stories.isFetchingNextPage}
              hasNextPage={stories.hasNextPage}
              fetchNextPage={stories.fetchNextPage}
              empty={
                <EmptyState
                  icon={SearchX}
                  title={t("search.noStories", { query })}
                  body={t("search.tryPeople")}
                  action={
                    <Button variant="secondary" shape="pill" onClick={() => selectScope("people")}>
                      {t("search.people")}
                    </Button>
                  }
                />
              }
            />
          ) : query.length < PEOPLE_SEARCH_MIN ? (
            <EmptyState icon={UserSearch} title={t("search.tooShort", { count: PEOPLE_SEARCH_MIN })} />
          ) : people.isLoading ? (
            <div className="flex justify-center py-10 text-ink-muted" role="status" aria-busy="true">
              <Spinner size={20} />
            </div>
          ) : peopleItems.length === 0 ? (
            <EmptyState
              icon={UserSearch}
              title={t("search.noPeople", { query })}
              body={t("search.tryStories")}
              action={
                <Button variant="secondary" shape="pill" onClick={() => selectScope("stories")}>
                  {t("search.stories")}
                </Button>
              }
            />
          ) : (
            <div className="flex flex-col gap-3">
              {peopleItems.map((user) => (
                <UserCard key={user.username} user={user} />
              ))}
              {people.hasNextPage && (
                <Button
                  variant="secondary"
                  shape="pill"
                  className="self-center"
                  loading={people.isFetchingNextPage}
                  onClick={() => void people.fetchNextPage()}
                >
                  {t("common.loadMore")}
                </Button>
              )}
            </div>
          )}

          <p className="mt-10 text-center text-caption text-ink-muted">
            <button type="button" onClick={() => navigate("/explore")} className="underline hover:text-ink">
              {t("search.browseInstead")}
            </button>
          </p>
        </>
      )}
    </PageContainer>
  );
}
