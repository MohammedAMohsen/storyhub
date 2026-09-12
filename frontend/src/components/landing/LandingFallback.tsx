import { useTranslation } from "react-i18next";
import { cn } from "@/lib/cn";
import { LogoMark } from "@/components/ui/Logo";
import { HeroActions } from "./HeroActions";
import { HERO_CARET, HERO_HEADLINE, HERO_STACK, HERO_WORDMARK } from "./heroLayout";

/**
 * What shows while the visitor page's chunk is on its way.
 *
 * The shared route fallback is a content skeleton — a title bar and two
 * blocks on the page canvas — and for the landing page it is the wrong shape
 * twice over: it promises a document, and it paints light before the hero
 * paints dark, so the page arrives with a flash. This is the hero's own
 * first frame instead: the deep plane and a caret.
 *
 * The caret has to be *the hero's* caret — same spot, same size — or the
 * hand-over shows as one caret vanishing and another appearing lower down.
 * So this is the hero's stack, built from the same classes, with everything
 * but the caret hidden: the wordmark line still takes its height, the
 * headline still reserves its lines, and the subtitle and buttons still wrap
 * the way they will in the current language. `visibility: hidden` rather
 * than leaving them out, because it is their boxes that put the caret where
 * it is. When the hero arrives, the wordmark and the sentence fade in over
 * this and nothing underneath them moves.
 */
export function LandingFallback() {
  const { t } = useTranslation();
  return (
    <div role="status" aria-busy="true" aria-label={t("common.loading")} className="bg-panel">
      <div aria-hidden="true" className={HERO_STACK}>
        <p className={cn(HERO_WORDMARK, "invisible")}>
          <LogoMark size={20} tone="on-panel" />
          STORYHUB
        </p>

        {/* The Typewriter's own two boxes: a full-width wrapper, then the
            measured headline with nothing typed yet. */}
        <div className="relative w-full">
          <p className={HERO_HEADLINE}>
            <span className={HERO_CARET} />
          </p>
        </div>

        <div className="invisible">
          <HeroActions revealed />
        </div>
      </div>
    </div>
  );
}
