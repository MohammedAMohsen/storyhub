import { useNavigate } from "react-router-dom";
import { Bookmark } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button, EmptyState } from "@/components/ui";
import { PageContainer } from "@/components/PageContainer";
import { PageMeta } from "@/components/PageMeta";
import { PageHeader } from "@/components/PageHeader";
import { StoryList } from "@/components/story/StoryList";
import { useBookmarks } from "@/hooks/useBookmarks";

export function Bookmarks() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const query = useBookmarks();
  const stories = query.data?.pages.flatMap((page) => page.results.map((b) => b.story)) ?? [];

  return (
    <PageContainer>
      <PageMeta title={t("nav.saved")} noIndex />
      <PageHeader icon={Bookmark} title={t("nav.saved")} />

      <StoryList
        stories={stories}
        isLoading={query.isLoading}
        isFetchingNextPage={query.isFetchingNextPage}
        hasNextPage={query.hasNextPage}
        fetchNextPage={query.fetchNextPage}
        empty={
          <EmptyState
            icon={Bookmark}
            title={t("empty.noSaved")}
            body={t("empty.noSavedBody")}
            action={
              <Button shape="pill" onClick={() => navigate("/")}>
                {t("empty.explore")}
              </Button>
            }
          />
        }
      />
    </PageContainer>
  );
}
