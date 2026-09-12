import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

const TYPING_SPEED_MS = 55;
const HOLD_MS = 5200;
const FADE_MS = 600;

type Phase = "typing" | "fading";

/**
 * The one piece of v1 personality worth keeping.
 *
 * It lived in the navigation rail, where it was wrong twice over: navigation is
 * for navigating, and a typing animation inside it competes with the links for
 * the same glance. Here it sits beside the reading column at full size, which
 * is what it always wanted to be.
 */
export function QuietCorner() {
  const { t } = useTranslation();
  const quotes = t("quiet.quotes", { returnObjects: true }) as string[];

  // A different line on each visit. With a fixed start, a library of
  // twenty-four still opened on the same sentence every time — which is
  // exactly what makes a rotation feel like a repeat.
  const [index, setIndex] = useState(() => Math.floor(Math.random() * Math.max(1, quotes.length)));
  const [chars, setChars] = useState(0);
  const [phase, setPhase] = useState<Phase>("typing");
  const [paused, setPaused] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReducedMotion(query.matches);
    sync();
    query.addEventListener("change", sync);
    return () => query.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    if (reducedMotion || paused || quotes.length === 0) return;
    const current = quotes[index] ?? "";

    if (phase === "typing") {
      if (chars < current.length) {
        const id = setTimeout(() => setChars((c) => c + 1), TYPING_SPEED_MS);
        return () => clearTimeout(id);
      }
      const id = setTimeout(() => setPhase("fading"), HOLD_MS);
      return () => clearTimeout(id);
    }

    const id = setTimeout(() => {
      setIndex((i) => (i + 1) % quotes.length);
      setChars(0);
      setPhase("typing");
    }, FADE_MS);
    return () => clearTimeout(id);
  }, [phase, chars, index, quotes, reducedMotion, paused]);

  if (quotes.length === 0) return null;

  return (
    <section className="relative">
      {/* An open quote, oversized and almost invisible, sitting behind the
          text the way a printed page sets one in the margin. It is the only
          decoration here, and at 13% opacity it reads as texture, not as an
          element competing for attention. */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -top-7 start-0 select-none font-display text-[5.5rem] leading-none text-accent/[0.13] rtl:-scale-x-100"
      >
        “
      </span>

      <h2 className="relative mb-2.5 flex items-center gap-2 text-caption font-semibold uppercase tracking-[0.18em] text-ink-muted">
        <span aria-hidden="true" className="h-px w-4 shrink-0 bg-accent/60" />
        {t("quiet.title")}
      </h2>

      {reducedMotion ? (
        <ul className="relative flex flex-col gap-2.5">
          {quotes.map((quote) => (
            <li key={quote} className="text-body-sm leading-relaxed text-ink-secondary">
              {quote}
            </li>
          ))}
        </ul>
      ) : (
        <p
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => setPaused(false)}
          className="relative min-h-[4.5rem] text-body-sm leading-relaxed text-ink-secondary transition-opacity"
          style={{
            transitionDuration: `${FADE_MS}ms`,
            opacity: phase === "fading" && !paused ? 0 : 1,
          }}
        >
          {(quotes[index] ?? "").slice(0, chars)}
          {/* A 1px hairline read as a 32px slab until the token collision in
              tokens.css was fixed. It is deliberately 1.5px and rounded now:
              a single pixel disappears on a low-DPI screen. */}
          <span
            aria-hidden="true"
            className="ms-1 inline-block h-[1.05em] w-[1.5px] translate-y-[0.15em] animate-caret rounded-full bg-accent/80"
          />
        </p>
      )}
    </section>
  );
}
