import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/cn";

export interface RailSection {
  id: string;
  labelKey: string;
}

/** Vertical rhythm of the ticks, in pixels — the glider moves in these. */
const TICK_STEP = 32;

/**
 * One dot per section, at the end edge, mid-screen.
 *
 * Which dot is lit is worked out from scroll position, not intersection —
 * the hero and the closing are pinned behind the sheet and would report
 * themselves "in view" the whole way down. The rule is simple: above the
 * sheet is the hero, below it is the closing, and in between it is whichever
 * section holds the middle of the screen.
 *
 * Ticks on a hairline. Nothing is boxed: seven short strokes hang from a
 * faint vertical line, the lit one is longer and in the brand colour with its
 * name beside it, and a small glider travels the line to meet it whenever the
 * lit one changes — that trip is the only motion, and it is what makes the
 * rail feel like an instrument rather than a list. The other names appear
 * under the pointer.
 *
 * Hidden until the hero has been scrolled past halfway — it slides in from
 * the edge — and hidden below `lg`, where the edge belongs to the thumb.
 */
export function SectionRail({
  sections,
  sheetId,
}: {
  sections: RailSection[];
  /** The scrolling sheet; its top and bottom bound the middle sections. */
  sheetId: string;
}) {
  const { t } = useTranslation();
  const [active, setActive] = useState(sections[0]?.id ?? "");
  const [shown, setShown] = useState(false);
  // A section that has removed itself — the featured story, on a site with
  // no stories yet — leaves an empty element behind. Its tick would light
  // for nothing and scroll to nothing, so ticks are only kept for sections
  // that actually have height. Stored as one string so a measurement that
  // finds nothing changed does not re-render the rail on every scroll frame.
  const [present, setPresent] = useState(() => sections.map((section) => section.id).join(" "));

  useEffect(() => {
    let frame = 0;

    const measure = () => {
      frame = 0;
      const middle = window.innerHeight / 2;
      const sheet = document.getElementById(sheetId);
      const first = sections[0];
      const last = sections[sections.length - 1];
      if (!sheet || !first || !last) return;

      setShown(window.scrollY > window.innerHeight * 0.45);
      setPresent(
        sections
          .filter((section, index) => {
            // The hero and the closing are never in the sheet, and never empty.
            if (index === 0 || index === sections.length - 1) return true;
            const node = document.getElementById(section.id);
            return node !== null && node.offsetHeight > 0;
          })
          .map((section) => section.id)
          .join(" ")
      );

      const rect = sheet.getBoundingClientRect();
      if (rect.top > middle) {
        setActive(first.id);
        return;
      }
      if (rect.bottom < middle) {
        setActive(last.id);
        return;
      }
      for (const section of sections.slice(1, -1)) {
        const node = document.getElementById(section.id);
        if (!node) continue;
        const box = node.getBoundingClientRect();
        if (box.top <= middle && box.bottom > middle) {
          setActive(section.id);
          return;
        }
      }
    };

    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };

    measure();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    // The sheet changes height without a scroll when a section's data
    // arrives (or does not); measure again when it does.
    const sheet = document.getElementById(sheetId);
    const observer = sheet ? new ResizeObserver(onScroll) : null;
    if (sheet) observer?.observe(sheet);
    return () => {
      if (frame) cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      observer?.disconnect();
    };
  }, [sections, sheetId]);

  const shownSections = sections.filter((section) => present.split(" ").includes(section.id));

  function go(index: number) {
    if (index === 0) {
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    if (index === shownSections.length - 1) {
      window.scrollTo({ top: document.documentElement.scrollHeight, behavior: "smooth" });
      return;
    }
    document.getElementById(shownSections[index].id)?.scrollIntoView({ behavior: "smooth" });
  }

  const activeIndex = Math.max(
    0,
    shownSections.findIndex((section) => section.id === active)
  );

  return (
    <nav
      aria-label={t("landing.rail.label")}
      className={cn(
        "fixed end-6 top-1/2 z-[var(--z-sticky)] hidden -translate-y-1/2 flex-col items-end transition-[opacity,transform] duration-500 ease-out lg:flex",
        shown ? "translate-x-0 opacity-100" : "pointer-events-none translate-x-3 opacity-0 rtl:-translate-x-3"
      )}
    >
      {/* The hairline the ticks hang from, and the glider that travels along
          it to whichever tick is lit. The glider's trip is the motion: the
          ticks themselves only lengthen and dim in place. */}
      <span aria-hidden="true" className="rail-line" />
      <span
        aria-hidden="true"
        className="rail-glider"
        style={{ transform: `translateY(${activeIndex * TICK_STEP}px)` }}
      />

      {shownSections.map((section, index) => {
        const current = section.id === active;
        return (
          <button
            key={section.id}
            type="button"
            onClick={() => go(index)}
            aria-label={t(section.labelKey)}
            aria-current={current ? "true" : undefined}
            style={{ height: TICK_STEP }}
            className="group relative flex items-center justify-end"
          >
            <span aria-hidden="true" className={cn("rail-label", current && "rail-label-on")}>
              {t(section.labelKey)}
            </span>
            <span
              aria-hidden="true"
              className={cn("rail-tick", current && "rail-tick-on")}
            />
          </button>
        );
      })}
    </nav>
  );
}
