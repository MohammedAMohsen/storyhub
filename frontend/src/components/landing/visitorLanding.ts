import { useLocation } from "react-router-dom";
import { useAuthStore } from "@/store/authStore";

/**
 * The single rule for when the visitor page replaces the feed — read by the
 * route that picks the page and by the layout that decides whether to draw the
 * application shell around it. Two consumers, one definition, so the two can
 * never disagree and render a landing page inside a navigation rail.
 *
 * Only the *bare* root. `/?category=opinion`, `/?tag=django` and `/?search=…`
 * are the feed with a filter on it — every link on the Explore page, the
 * companion column and the search box builds one of those — and for a while
 * this rule caught them too, which quietly locked visitors out of browsing
 * altogether: every category link bounced back to the landing page. A filter
 * in the URL means the visitor asked for stories, and they get stories.
 *
 * There is no loading state to guard against. Zustand's `persist` middleware
 * rehydrates synchronously from `localStorage` while the store is created, so
 * `isAuthenticated` is already correct on the first render and a signed-in
 * member never sees a frame of the visitor page. `RequireAuth` has always
 * relied on the same guarantee.
 */
export function useVisitorLanding(): boolean {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const { pathname, search } = useLocation();
  return !isAuthenticated && pathname === "/" && search === "";
}
