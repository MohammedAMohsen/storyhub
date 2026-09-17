import { Suspense } from "react";
import { Outlet } from "react-router-dom";
import { Rail } from "./Rail";
import { TopBar } from "./TopBar";
import { MobileNav } from "./MobileNav";
import { NotificationsPanel } from "./NotificationsPanel";
import { RouteFallback } from "@/components/RouteFallback";
import { useVisitorLanding } from "@/components/landing/visitorLanding";
import { useChrome } from "@/store/themeStore";
import { LandingFallback } from "@/components/landing/LandingFallback";
import { InstallPrompt } from "@/components/InstallPrompt";

/**
 * The rail sits at the viewport's inline-start edge — global navigation has to
 * be anchored, and capping the whole shell left it floating mid-page. The
 * reading column is the thing that is bounded, and it widens with the display
 * so a large screen is not mostly empty.
 */
export function AppLayout() {
  // The visitor page brings its own header and owns the full width, so the
  // shell steps aside for it. Deciding here rather than moving the route out
  // of this layout keeps the rail and the notifications panel mounted, so
  // signing in swaps the page without rebuilding the whole application.
  const visitorLanding = useVisitorLanding();
  // Top bar and bottom nav are surface coloured; so are the bars around them.
  useChrome("surface");

  if (visitorLanding) {
    return (
      // Its own fallback: the landing page's first frame, not a content
      // skeleton that would flash light before the hero paints dark.
      // No install card here: the visitor page is the invitation to read,
      // and asking someone to install a site they have not used yet is the
      // wrong first word. The card waits for the pages inside.
      <Suspense fallback={<LandingFallback />}>
        <Outlet />
      </Suspense>
    );
  }

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <div className="flex w-full">
        <Rail />
        <div className="flex min-w-0 flex-1 flex-col">
          <TopBar />
          <main className="w-full px-4 pb-24 pt-6 md:px-6 md:pb-16">
            {/* Scoped here so a route chunk loading never removes the shell. */}
            <Suspense fallback={<RouteFallback />}>
              <Outlet />
            </Suspense>
          </main>
        </div>
      </div>
      <MobileNav />
      <NotificationsPanel />
      <InstallPrompt />
    </div>
  );
}
