import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { PageMeta } from "@/components/PageMeta";
import { LandingHeader } from "@/components/landing/LandingHeader";
import { LandingHero } from "@/components/landing/LandingHero";
import { FeaturedStory } from "@/components/landing/FeaturedStory";
import { TopicsCompass } from "@/components/landing/TopicsCompass";
import { DraftToStory } from "@/components/landing/DraftToStory";
import { AfterPublish } from "@/components/landing/AfterPublish";
import { WriterProfile } from "@/components/landing/WriterProfile";
import { ClosingSection } from "@/components/landing/ClosingSection";
import { SectionRail, type RailSection } from "@/components/landing/SectionRail";
import { useThemeStore } from "@/store/themeStore";

const SHEET_ID = "landing-sheet";

/** The page's chapters, in order — what the rail points at. */
const SECTIONS: RailSection[] = [
  { id: "landing-hero", labelKey: "landing.rail.hero" },
  { id: "landing-featured", labelKey: "landing.rail.featured" },
  { id: "landing-topics", labelKey: "landing.rail.topics" },
  { id: "landing-editor", labelKey: "landing.rail.editor" },
  { id: "landing-notify", labelKey: "landing.rail.notify" },
  { id: "landing-writer", labelKey: "landing.rail.writer" },
  { id: "landing-close", labelKey: "landing.rail.close" },
];

/**
 * What a signed-out visitor sees at the root, and nowhere else.
 *
 * Deliberately outside `AppLayout`: the navigation rail is a member's
 * furniture, and showing a stranger seven doors they cannot open is not a
 * welcome. Every other public route — a story, a profile, explore, help —
 * keeps the real application shell, because a visitor who arrived on a shared
 * link came for the thing at the end of that link, not for a pitch.
 *
 * The page is one dark plane with a sheet sliding over it. The hero is pinned
 * at the top and the closing is pinned at the bottom; between them the five
 * sections travel as one opaque sheet. Scroll, and the sheet rises over the
 * hero; keep going, and it lifts away from the closing. The two planes never
 * move, which is what makes them read as the same surface.
 *
 * The structure that makes that work:
 *
 *   act  (relative, z-10)         ← stacks above the closing
 *     hero   (sticky top-0, z-0)  ← pinned while the sheet covers it
 *     sheet  (relative, z-10)     ← opaque; scrolls over the hero
 *   closing  (sticky bottom-0)    ← pinned beneath the act's far end
 *
 * The act's own z-index is what keeps the closing hidden until the sheet has
 * passed: without it the closing, being later in the document, would paint
 * over the hero from the very first frame.
 */
export function Landing() {
  // The bars around the page take the deep panel's tone while the visitor
  // page is up; the surface again the moment it is left (the layout around
  // it does not remount, so this one restores it itself).
  const setChrome = useThemeStore((s) => s.setChrome);
  useEffect(() => {
    setChrome("panel");
    return () => setChrome("surface");
  }, [setChrome]);

  const { t } = useTranslation();

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <PageMeta description={t("landing.meta")} />
      <LandingHeader />
      <SectionRail sections={SECTIONS} sheetId={SHEET_ID} />

      <main>
        <div className="relative z-10">
          {/* Not wrapped: `sticky` is bounded by its parent's box, and a
              wrapper the same height as the hero would pin it to nothing. The
              rail never needs the hero's or the closing's element — it finds
              them from the sheet's edges and scrolls to the page's ends. */}
          <LandingHero />

          <div id={SHEET_ID} className="landing-sheet">
            <div aria-hidden="true" className="sheet-seam sheet-seam-top" />
            <div id="landing-featured">
              <FeaturedStory />
            </div>
            <div id="landing-topics">
              <TopicsCompass />
            </div>
            <div id="landing-editor">
              <DraftToStory />
            </div>
            <div id="landing-notify">
              <AfterPublish />
            </div>
            <div id="landing-writer">
              <WriterProfile />
            </div>
            <div aria-hidden="true" className="sheet-seam sheet-seam-bottom" />
          </div>
        </div>

        <ClosingSection />
      </main>
    </div>
  );
}
