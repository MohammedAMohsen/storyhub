import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/cn";
import { prefersReducedMotion } from "@/lib/motion";
import { HERO_CARET, HERO_HEADLINE } from "./heroLayout";
import {
  buildScript,
  perform,
  REST_CUE,
  REVEAL_CUE,
  WORK_CUE,
  type TypingScript,
} from "./humanTyping";

/**
 * The hero's headline, written in front of the visitor — and then written
 * again, differently, for as long as they are watching.
 *
 * Accessibility first, because a heading whose text changes hundreds of times
 * is hostile to a screen reader and meaningless to a crawler: the real heading
 * is rendered once, complete, from the first paint, and visually hidden. What
 * animates is decoration, and is marked as such.
 *
 * Reduced motion is handled by never starting the performance and rendering
 * the finished sentence — the global CSS rule in base.css cannot reach a timer.
 */
export function Typewriter({
  copy,
  headingId,
  onReveal,
  className,
}: {
  copy: TypingScript;
  /** Rendered as the accessible heading text. */
  headingId?: string;
  /** Fired partway through, once the supporting content should appear. */
  onReveal?: () => void;
  className?: string;
}) {
  // Read once, at mount. Someone changing this preference mid-visit is not
  // worth restarting a sentence over.
  const [reduced] = useState(prefersReducedMotion);
  const [typed, setTyped] = useState("");
  // The writer has stopped to look at the line; the caret slows to match.
  const [resting, setResting] = useState(false);

  // Held in a ref so a caller that forgets to memoise its callback cannot
  // restart the performance halfway through a word.
  const revealRef = useRef(onReveal);
  useEffect(() => {
    revealRef.current = onReveal;
  });

  useEffect(() => {
    if (reduced) {
      revealRef.current?.();
      return;
    }

    let live = true;

    function start() {
      void perform({
        moves: buildScript(copy),
        loop: true,
        onText: setTyped,
        onCue: (name) => {
          if (name === REVEAL_CUE) revealRef.current?.();
          else if (name === REST_CUE) setResting(true);
          else if (name === WORK_CUE) setResting(false);
        },
        isLive: () => live,
      });
    }

    function onVisible() {
      if (document.hidden || !live) return;
      document.removeEventListener("visibilitychange", onVisible);
      start();
    }

    // A tab opened in the background — middle-clicked, or "open in new tab" —
    // has its timers clamped to roughly one tick a second, and to one a minute
    // after five minutes hidden. That turns a twenty-second performance into
    // several minutes of a sentence crawling out one letter at a time. Wait
    // until the page is actually being looked at before starting it.
    if (document.hidden) {
      // But reveal the supporting content immediately rather than leaving it
      // behind the cue. The cue is a piece of *timing*, and the two buttons on
      // this page must never depend on an event that might not arrive —
      // embedded and previewing contexts can report hidden indefinitely, and
      // an empty hero with no way out of it is the one unacceptable outcome.
      revealRef.current?.();
      document.addEventListener("visibilitychange", onVisible);
    } else {
      start();
    }

    return () => {
      live = false;
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [copy, reduced]);

  // Derived rather than stored, so switching language with reduced motion on
  // shows the new sentence without an effect writing state to catch up.
  const shown = reduced ? copy.final : typed;

  return (
    <div className={cn("relative", className)}>
      {/* The heading a machine reads: complete, stable, present immediately. */}
      <h1 id={headingId} className="sr-only">
        {copy.final}
      </h1>

      {/* The measure and the reserved height are shared with the loading
          fallback (see heroLayout.ts), whose caret has to start exactly where
          this one does. */}
      <p aria-hidden="true" className={HERO_HEADLINE}>
        {shown}
        <span
          className={cn(HERO_CARET, (resting || reduced) && "[animation-duration:2.4s]")}
        />
      </p>
    </div>
  );
}
