import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Archive, BookOpen, FileEdit, PenLine } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button, EmptyState, Tab, TabList, Tabs } from "@/components/ui";
import { PageContainer } from "@/components/PageContainer";
import { PageHeader } from "@/components/PageHeader";
import { PageMeta } from "@/components/PageMeta";
import { StoryList } from "@/components/story/StoryList";
import { useMyStories, type StoryStatus } from "@/hooks/useMyStories";

const TABS: { value: StoryStatus; labelKey: string }[] = [
  { value: "Published", labelKey: "story.status.published" },
  { value: "Draft", labelKey: "story.status.draft" },
  { value: "Archived", labelKey: "story.status.archived" },
];

const EMPTY_STATES: Record<StoryStatus, { icon: typeof BookOpen; title: string; body: string }> = {
  Published: { icon: BookOpen, title: "empty.noStories", body: "empty.noStoriesBody" },
  Draft: { icon: FileEdit, title: "empty.noDrafts", body: "empty.noDraftsBody" },
  Archived: { icon: Archive, title: "empty.noArchived", body: "empty.noArchivedBody" },
};

export function MyStories() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [status, setStatus] = useState<StoryStatus>("Published");

  const query = useMyStories(status);
  const stories = query.data?.pages.flatMap((page) => page.results) ?? [];
  const empty = EMPTY_STATES[status];

  return (
    <PageContainer>
      <PageMeta title={t("nav.myStories")} noIndex />
      <PageHeader icon={BookOpen} title={t("nav.myStories")} />

      <Tabs value={status} onValueChange={(value) => setStatus(value as StoryStatus)}>
        <TabList label={t("nav.myStories")} className="mb-6">
          {TABS.map((tab) => (
            <Tab key={tab.value} value={tab.value}>
              {t(tab.labelKey)}
            </Tab>
          ))}
        </TabList>
      </Tabs>

      <StoryList
        showStatus
        stories={stories}
        isLoading={query.isLoading}
        isFetchingNextPage={query.isFetchingNextPage}
        hasNextPage={query.hasNextPage}
        fetchNextPage={query.fetchNextPage}
        empty={
          <EmptyState
            icon={empty.icon}
            title={t(empty.title)}
            body={t(empty.body)}
            action={
              status === "Published" ? (
                <Button shape="pill" onClick={() => navigate("/write")}>
                  <PenLine size={16} aria-hidden="true" />
                  {t("nav.write")}
                </Button>
              ) : undefined
            }
          />
        }
      />
    </PageContainer>
  );
}
