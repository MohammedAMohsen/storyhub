import { Link } from "react-router-dom";
import { Compass } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useCategoryLabel } from "@/lib/categoryLabel";
import { cardClass, Chip, Skeleton } from "@/components/ui";
import { cn } from "@/lib/cn";
import { PageMeta } from "@/components/PageMeta";
import { ExploreSpotlight } from "./ExploreSpotlight";
import { useCategories } from "@/hooks/useCategories";
import { usePopularTags } from "@/hooks/usePopularTags";

/**
 * Replaces the permanent 280px right sidebar. Categories and tags are a
 * destination people visit occasionally, not a panel worth a fifth of every screen.
 */
export function Explore() {
  const { t } = useTranslation();
  const categoryLabel = useCategoryLabel();
  const { data: categories, isLoading: loadingCategories } = useCategories();
  const { data: tags, isLoading: loadingTags } = usePopularTags();

  return (
    <div className="flex w-full flex-col gap-10">
      <PageMeta
        title={t("nav.explore")}
        description="Browse StoryHub by category and tag."
      />

      <header className="flex items-center gap-3">
        <span className="flex size-10 items-center justify-center rounded-full bg-accent-subtle text-accent-on-subtle">
          <Compass size={20} aria-hidden="true" />
        </span>
        <h1 className="text-h1">{t("nav.explore")}</h1>
      </header>

      <section>
        <h2 className="mb-4 text-label uppercase tracking-wide text-ink-muted">
          {t("editor.category")}
        </h2>
        {loadingCategories ? (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <Skeleton key={i} className="h-14 rounded-lg" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {categories?.map((category) => (
              <Link
                key={category.id}
                to={`/?category=${encodeURIComponent(category.slug)}`}
                className={cn(
                  cardClass({ interactive: true }),
                  "flex h-14 items-center px-4 text-body-sm font-semibold text-ink"
                )}
              >
                {categoryLabel(category.name)}
              </Link>
            ))}
          </div>
        )}
      </section>

      <section>
        <h2 className="mb-4 text-label uppercase tracking-wide text-ink-muted">
          {t("editor.tags")}
        </h2>
        {loadingTags ? (
          <div className="flex flex-wrap gap-2">
            {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
              <Skeleton key={i} className="h-7 w-20 rounded-full" />
            ))}
          </div>
        ) : (
          <div className="flex flex-wrap gap-2">
            {tags?.map((tag) => (
              <Chip key={tag.id} to={`/?tag=${encodeURIComponent(tag.name)}`}>
                <bdi>#{tag.name}</bdi>
              </Chip>
            ))}
          </div>
        )}
      </section>

      {categories && categories.length > 0 && <ExploreSpotlight categories={categories} />}
    </div>
  );
}
