import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { DotField } from "@/components/ui/DotField";

const WORD_INTERVAL_MS = 3400;

/**
 * Composition mirrors v1: an arc bleeding off the top corner with a point riding
 * it, a survey mark running off the bottom, the magnetic dot field across the
 * plane, and the word block centred. The shapes drift a few pixels against the
 * pointer — enough to feel alive, far too little to distract.
 *
 * Everything drawn here uses the panel accent, not the theme accent: the panel
 * is the deepest plane in both themes, and the light-mode accent is a dark
 * petrol that vanishes against it.
 */
export function AuthPanel() {
  const { t } = useTranslation();
  // The eight words live in the locale files like every other string. They were
  // the last piece of English left showing in the Arabic interface.
  const words = t("auth.panelWords", { returnObjects: true }) as string[];
  const wordCount = words.length;
  const panelRef = useRef<HTMLElement>(null);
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
    if (!animate) return;
    if (wordCount === 0) return;
    const id = window.setInterval(() => setIndex((i) => (i + 1) % wordCount), WORD_INTERVAL_MS);
    return () => window.clearInterval(id);
    // `wordCount`, not `words`: switching language must restart the cycle,
    // but a fresh array identity on every render must not.
  }, [animate, wordCount]);

  // Written straight to CSS variables on the panel: no React state, so pointer
  // movement never triggers a render.
  useEffect(() => {
    const panel = panelRef.current;
    if (!panel || !animate) return;

    let frame = 0;
    let nextX = 0;
    let nextY = 0;

    const apply = () => {
      frame = 0;
      panel.style.setProperty("--drift-x", nextX.toFixed(3));
      panel.style.setProperty("--drift-y", nextY.toFixed(3));
    };

    const onMove = (event: PointerEvent) => {
      const rect = panel.getBoundingClientRect();
      nextX = (event.clientX - rect.left) / rect.width - 0.5;
      nextY = (event.clientY - rect.top) / rect.height - 0.5;
      if (!frame) frame = requestAnimationFrame(apply);
    };

    const onLeave = () => {
      nextX = 0;
      nextY = 0;
      if (!frame) frame = requestAnimationFrame(apply);
    };

    panel.addEventListener("pointermove", onMove);
    panel.addEventListener("pointerleave", onLeave);
    return () => {
      if (frame) cancelAnimationFrame(frame);
      panel.removeEventListener("pointermove", onMove);
      panel.removeEventListener("pointerleave", onLeave);
    };
  }, [animate]);

  return (
    <aside
      ref={panelRef}
      className="relative hidden overflow-hidden border-s border-border bg-panel lg:flex lg:w-1/2 lg:items-center lg:justify-center"
    >
      <DotField className="pointer-events-none absolute inset-0" />

      {/* Survey mark, running off the bottom-inline-start corner. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-16 -start-16 size-72 transition-transform duration-500 ease-out"
        style={{
          transform:
            "translate3d(calc(var(--drift-x, 0) * 10px), calc(var(--drift-y, 0) * 10px), 0)",
        }}
      >
        <svg
          viewBox="0 0 400 400"
          fill="none"
          stroke="currentColor"
          strokeOpacity="0.45"
          className="text-panel-accent"
        >
          <circle cx="200" cy="200" r="160" />
          <circle cx="200" cy="200" r="78" />
          <line x1="200" y1="0" x2="200" y2="400" />
          <line x1="0" y1="200" x2="400" y2="200" />
        </svg>
      </div>

      <div
        aria-hidden="true"
        className="pointer-events-none absolute -end-32 -top-40 transition-transform duration-500 ease-out"
        style={{
          transform:
            "translate3d(calc(var(--drift-x, 0) * -18px), calc(var(--drift-y, 0) * -18px), 0)",
        }}
      >
        <div
          className={`size-[28rem] rounded-full border border-panel-accent/45 ${
            animate ? "animate-[spin_90s_linear_infinite]" : ""
          }`}
        >
          <span className="absolute start-1/2 top-0 size-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-panel-accent" />
        </div>
      </div>

      <div className="pointer-events-none relative px-14 text-center">
        <p className="mb-5 font-display text-caption tracking-[0.35em] text-on-panel/45">
          <span className="text-panel-accent">{String(index + 1).padStart(2, "0")}</span>
          {" / "}
          {String(wordCount).padStart(2, "0")}
        </p>

        <span className="mx-auto flex w-fit flex-col">
          <span
            key={words[index] ?? index}
            className="animate-fade-in font-display text-[3.25rem] font-semibold leading-none text-on-panel xl:text-[4rem]"
          >
            {words[index] ?? ""}
          </span>
          <span className="mt-5 h-1.5 w-full rounded-full bg-panel-accent" />
        </span>

        <p className="mx-auto mt-9 max-w-[19rem] text-body-sm leading-relaxed text-on-panel/55">
          {t("auth.panelTagline")}
        </p>
      </div>
    </aside>
  );
}
