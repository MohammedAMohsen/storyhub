import { useCallback } from "react";
import { useTranslation } from "react-i18next";
import { useCategories } from "@/hooks/useCategories";

/**
 * The label to show for a category, in the interface's language.
 *
 * A category has two keys and one label. The `name` is what a story carries
 * and what the editor matches on; the `slug` is what a URL carries and what
 * the API filters by. Neither changes with the language — only the *label*
 * does. The Arabic label lives on the category itself, so this looks it up in
 * the cached category list and falls back to the English name whenever the
 * Arabic one has not been filled in yet — a new category shows up
 * untranslated rather than not at all.
 */
export function useCategoryLabel(): (name: string | null | undefined) => string {
  const { i18n } = useTranslation();
  const { data: categories } = useCategories();
  const arabic = i18n.resolvedLanguage === "ar";

  return useCallback(
    (name) => {
      if (!name) return "";
      if (!arabic) return name;
      return categories?.find((category) => category.name === name)?.name_ar || name;
    },
    [arabic, categories]
  );
}

/**
 * The same label, found from the slug — for the one place that has only the
 * URL to go on: the feed's "filtered by" line. Until the category list has
 * arrived the slug itself is shown, which is at least readable.
 */
export function useCategorySlugLabel(): (slug: string | null | undefined) => string {
  const { i18n } = useTranslation();
  const { data: categories } = useCategories();
  const arabic = i18n.resolvedLanguage === "ar";

  return useCallback(
    (slug) => {
      if (!slug) return "";
      const category = categories?.find((candidate) => candidate.slug === slug);
      if (!category) return slug;
      return (arabic && category.name_ar) || category.name;
    },
    [arabic, categories]
  );
}
