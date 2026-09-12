import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useCategoryLabel } from "@/lib/categoryLabel";
import type { Category } from "@/types";

const ROTATE_MS = 2800;

/**
 * Explore's own moment of personality. The quiet corner belongs to the sidebar;
 * repeating it verbatim here said nothing new. This one is about the page it
 * sits on: it keeps offering somewhere to go next.
 */
export function ExploreSpotlight({ categories }: { categories: Category[] }) {
  const { t } = useTranslation();
  const categoryLabel = useCategoryLabel();
  const [index, setIndex] = useState(0);
  const [animate, setAnimate] = useState(true);

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setAnimate(!query.matches);
    sync();
    query.addEventListener("change", sync);
    return () => query.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    if (!animate || categories.length < 2) return;
    const id = window.setInterval(() => setIndex((i) => (i + 1) % categories.length), ROTATE_MS);
    return () => window.clearInterval(id);
  }, [animate, categories.length]);

  const current = categories[index % Math.max(categories.length, 1)];
  if (!current) return null;

  return (
    <section className="relative overflow-hidden rounded-lg border border-border bg-surface px-6 py-7">
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute -end-16 -top-16 size-48 rounded-full border border-accent/20 ${
          animate ? "animate-[spin_60s_linear_infinite]" : ""
        }`}
      >
        <span className="absolute start-1/2 top-0 size-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-accent" />
      </div>

      <p className="text-caption uppercase tracking-[0.2em] text-ink-muted">
        {t("explore.spotlightLabel")}
      </p>

      <p className="mt-3 flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
        <span className="text-body-sm text-ink-muted">{t("explore.spotlightTry")}</span>
        <Link
          key={current.id}
          to={`/?category=${encodeURIComponent(current.slug)}`}
          className="animate-fade-in font-display text-h2 text-accent transition-colors duration-150 hover:text-accent-hover"
        >
          {categoryLabel(current.name)}
        </Link>
      </p>

      <Link
        to={`/?category=${encodeURIComponent(current.slug)}`}
        className="mt-4 inline-flex items-center gap-1.5 text-body-sm font-semibold text-ink transition-colors duration-150 hover:text-accent"
      >
        {t("explore.spotlightCta")}
        <ArrowRight size={15} aria-hidden="true" className="rtl:-scale-x-100" />
      </Link>
    </section>
  );
}
