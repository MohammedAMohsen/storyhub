import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/cn";
import { prefersReducedMotion } from "@/lib/motion";
import { LogoMark } from "@/components/ui/Logo";
import { useCategories } from "@/hooks/useCategories";
import { usePopularTags } from "@/hooks/usePopularTags";
import { useCategoryLabel } from "@/lib/categoryLabel";
import { Reveal } from "./Reveal";
import { SectionHead } from "./SectionHead";

/** The stage's coordinate space; everything is placed in percentages of it. */
const W = 100;
const H = 100;
const CX = 50;
const CY = 50;
/** Inner ring (categories) and outer ring (tags), as fractions of the stage. */
const INNER = { rx: 34, ry: 33 };
const OUTER = { rx: 46, ry: 46 };

/** Most tags the ring will hold before it becomes a fog of labels. */
const MAX_TAGS = 16;

function pointOn(ring: { rx: number; ry: number }, angleDeg: number) {
  const a = ((angleDeg - 90) * Math.PI) / 180;
  return { x: CX + ring.rx * Math.cos(a), y: CY + ring.ry * Math.sin(a) };
}

/**
 * The site's subjects, laid out on the survey mark from the hero.
 *
 * Explore lists them; this maps them. The categories sit on the inner ring
 * at even intervals with a spoke back to the centre, the tags ride the outer
 * ring at a half-step offset so nothing lines up, and a point circles the
 * inner ring the way the orbit's does on the plane. Every label is a real
 * category or tag from the API and a real link into the filtered feed, so
 * the map grows on its own as people write.
 *
 * Below `md` the geometry gives way to two rows of chips: an ellipse of
 * labels does not survive a phone's width.
 */
export function TopicsCompass() {
  const { t } = useTranslation();
  const categoryLabel = useCategoryLabel();
  const categories = useCategories();
  const tags = usePopularTags();
  const [hovered, setHovered] = useState<string | null>(null);
  const [reduced] = useState(prefersReducedMotion);

  const placed = useMemo(() => {
    const cats = categories.data ?? [];
    const tgs = (tags.data ?? []).slice(0, MAX_TAGS);
    return {
      categories: cats.map((category, index) => ({
        ...category,
        ...pointOn(INNER, (360 / Math.max(cats.length, 1)) * index),
      })),
      tags: tgs.map((tag, index) => ({
        ...tag,
        ...pointOn(OUTER, (360 / Math.max(tgs.length, 1)) * (index + 0.5)),
      })),
    };
  }, [categories.data, tags.data]);

  // Nothing to map yet: the section stays out rather than drawing an empty
  // instrument. A brand-new site is not the moment to show an empty ring.
  if (placed.categories.length === 0 && placed.tags.length === 0) return null;

  return (
    <div className="mx-auto w-full max-w-[1100px] px-5 py-section md:px-8">
      <SectionHead
        eyebrow={t("landing.topics.eyebrow")}
        title={t("landing.topics.title")}
        body={t("landing.topics.body")}
      />

      {/* ── the map, from md up ── */}
      <Reveal delay={120} className="mx-auto mt-10 hidden max-w-[52rem] md:block">
        <div className="relative aspect-[13/9] w-full">
          <svg
            viewBox={`0 0 ${W} ${H}`}
            preserveAspectRatio="none"
            aria-hidden="true"
            className="absolute inset-0 size-full text-accent"
            fill="none"
            stroke="currentColor"
          >
            <ellipse
              cx={CX}
              cy={CY}
              rx={INNER.rx}
              ry={INNER.ry}
              strokeOpacity="0.38"
              vectorEffect="non-scaling-stroke"
            />
            <ellipse
              cx={CX}
              cy={CY}
              rx={OUTER.rx}
              ry={OUTER.ry}
              strokeOpacity="0.18"
              strokeDasharray="0.6 1.2"
              vectorEffect="non-scaling-stroke"
            />
            <line x1={CX} y1={2} x2={CX} y2={H - 2} strokeOpacity="0.12" vectorEffect="non-scaling-stroke" />
            <line x1={2} y1={CY} x2={W - 2} y2={CY} strokeOpacity="0.12" vectorEffect="non-scaling-stroke" />

            {/* A spoke to each category; the hovered one lights up. */}
            {placed.categories.map((category) => (
              <line
                key={category.id}
                x1={CX}
                y1={CY}
                x2={category.x}
                y2={category.y}
                vectorEffect="non-scaling-stroke"
                className="transition-[stroke-opacity] duration-300"
                strokeOpacity={hovered === category.slug ? 0.7 : 0.14}
              />
            ))}

            {/* The rider: a circle turned inside a squashed group traces the
                inner ellipse exactly. SMIL, because a CSS transform on an SVG
                group has no dependable origin across engines. Skipped under
                reduced motion, where the point simply rests at the top. */}
            <g transform={`translate(${CX} ${CY}) scale(1 ${INNER.ry / INNER.rx})`}>
              <g>
                {!reduced && (
                  <animateTransform
                    attributeName="transform"
                    type="rotate"
                    from="0"
                    to="360"
                    dur="80s"
                    repeatCount="indefinite"
                  />
                )}
                <circle cx="0" cy={-INNER.rx} r="0.7" fill="currentColor" stroke="none" />
              </g>
            </g>
          </svg>

          {/* The centre: the mark. */}
          <span className="absolute left-1/2 top-1/2 flex size-14 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-border bg-surface shadow-sm">
            <LogoMark size={22} />
          </span>

          {placed.categories.map((category) => (
            <Link
              key={category.id}
              to={`/stories?category=${encodeURIComponent(category.slug)}`}
              onMouseEnter={() => setHovered(category.slug)}
              onMouseLeave={() => setHovered(null)}
              onFocus={() => setHovered(category.slug)}
              onBlur={() => setHovered(null)}
              style={{ left: `${category.x}%`, top: `${category.y}%` }}
              className={cn(
                "absolute -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-full border-[1.5px] bg-surface px-3.5 py-1.5 text-label text-ink shadow-sm transition-[border-color,box-shadow,transform] duration-200",
                hovered === category.slug
                  ? "-translate-y-[calc(50%+2px)] border-accent shadow-[0_0_0_4px_color-mix(in_oklab,var(--c-accent)_14%,transparent)]"
                  : "border-accent/50"
              )}
            >
              {categoryLabel(category.name)}
            </Link>
          ))}

          {placed.tags.map((tag) => (
            <Link
              key={tag.id}
              to={`/stories?tag=${encodeURIComponent(tag.name)}`}
              style={{ left: `${tag.x}%`, top: `${tag.y}%` }}
              className="absolute inline-flex -translate-x-1/2 -translate-y-1/2 items-center gap-1.5 whitespace-nowrap text-caption text-ink-secondary transition-colors duration-150 hover:text-accent"
            >
              <span className="size-1.5 rounded-full bg-accent" aria-hidden="true" />
              <bdi>{tag.name}</bdi>
            </Link>
          ))}
        </div>
      </Reveal>

      {/* ── the same subjects as chips, below md ── */}
      <Reveal delay={120} className="mt-8 md:hidden">
        <div className="flex flex-wrap justify-center gap-2">
          {placed.categories.map((category) => (
            <Link
              key={category.id}
              to={`/stories?category=${encodeURIComponent(category.slug)}`}
              className="rounded-full border-[1.5px] border-accent/50 bg-surface px-3.5 py-1.5 text-label text-ink"
            >
              {categoryLabel(category.name)}
            </Link>
          ))}
        </div>
        <div className="mt-4 flex flex-wrap justify-center gap-x-4 gap-y-2">
          {placed.tags.map((tag) => (
            <Link
              key={tag.id}
              to={`/stories?tag=${encodeURIComponent(tag.name)}`}
              className="inline-flex items-center gap-1.5 text-caption text-ink-secondary"
            >
              <span className="size-1.5 rounded-full bg-accent" aria-hidden="true" />
              <bdi>{tag.name}</bdi>
            </Link>
          ))}
        </div>
      </Reveal>
    </div>
  );
}
