import { useCallback, useMemo, useState } from "react";
import { ChevronDown } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/cn";
import { LogoMark } from "@/components/ui/Logo";
import { LandingPlane } from "./LandingPlane";
import { Typewriter } from "./Typewriter";
import { HeroActions } from "./HeroActions";
import { HERO_STACK, HERO_WORDMARK } from "./heroLayout";
import type { TypingScript } from "./humanTyping";

/**
 * The full first screen — `100svh`, not `100vh`. `vh` on mobile is measured
 * against the *largest* viewport, so a hero sized in it is taller than the
 * screen for as long as the address bar is showing; `svh` is the small
 * viewport, and fits from the first frame.
 *
 * Pinned. `sticky top-0` keeps it where it is while the sheet of sections
 * after it slides up over it — the plane does not scroll; the page does. It
 * needs no seam of its own any more: the sheet's top edge carries the light.
 *
 * A full screen means more room, and the room is filled with *space*, not
 * with bigger type or a second moving element. The headline stays at its
 * measure; the wordmark, sentence, buttons and cue simply sit further apart,
 * and the cue sits at the bottom edge to say the page continues.
 */
export function LandingHero() {
  const { t, i18n } = useTranslation();
  const [revealed, setRevealed] = useState(false);

  // Memoised on the language, not on `t`: a fresh object every render would
  // restart the performance mid-sentence, but switching language must restart
  // it — the script is made of translated words.
  const script = useMemo<TypingScript>(
    () => ({
      opening: t("landing.typing.opening"),
      firstHead: t("landing.typing.firstHead"),
      firstSlip: t("landing.typing.firstSlip"),
      firstRest: t("landing.typing.firstRest"),
      second: t("landing.typing.second"),
      detour: t("landing.typing.detour"),
      final: t("landing.typing.final"),
      secondStem: t("landing.typing.secondStem"),
      secondWrong: t("landing.typing.secondWrong"),
      secondRightHead: t("landing.typing.secondRightHead"),
      secondRightTail: t("landing.typing.secondRightTail"),
      thirdStem: t("landing.typing.thirdStem"),
      thirdWrong: t("landing.typing.thirdWrong"),
      thirdRight: t("landing.typing.thirdRight"),
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [i18n.resolvedLanguage]
  );

  const reveal = useCallback(() => setRevealed(true), []);

  function scrollToNext() {
    document.getElementById("landing-featured")?.scrollIntoView({ behavior: "smooth" });
  }

  return (
    <LandingPlane className="sticky top-0 z-0 min-h-[100svh]">
      {/* The stack's classes are shared with the loading fallback, which has
          to put its caret exactly where this one starts. */}
      <div className={HERO_STACK}>
        {/* The mark and the name at full contrast. Not bigger, not lit — a
            wordmark that competes with the headline gives the page two
            headlines. Presence comes from the mark beside it and from the
            letters being white rather than grey. */}
        <p aria-hidden="true" className={HERO_WORDMARK}>
          <LogoMark size={20} tone="on-panel" />
          STORYHUB
        </p>

        <Typewriter
          copy={script}
          headingId="landing-title"
          onReveal={reveal}
          className="w-full"
        />

        <HeroActions revealed={revealed} />
      </div>

      {/* A real control, not a hint: a bordered disc with a chevron, and it
          scrolls the page when pressed. It floats — a slow bob and a slower
          breath of glow — so it reads as something hovering above the page
          rather than printed on it. */}
      <div
        className={cn(
          "absolute inset-x-0 bottom-10 flex justify-center transition-opacity duration-700",
          revealed ? "opacity-100" : "pointer-events-none opacity-0"
        )}
      >
        <button
          type="button"
          onClick={scrollToNext}
          aria-label={t("landing.hero.scrollCue")}
          className="cue-float flex size-12 items-center justify-center rounded-full border border-on-panel/30 bg-on-panel/[0.06] text-on-panel/85 backdrop-blur-sm transition-colors duration-200 hover:border-panel-accent hover:text-panel-accent"
        >
          <ChevronDown size={20} aria-hidden="true" />
        </button>
      </div>
    </LandingPlane>
  );
}
