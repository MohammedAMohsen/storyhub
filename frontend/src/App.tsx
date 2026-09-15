import { lazy, Suspense } from "react";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AppLayout } from "@/components/layout/AppLayout";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { RedirectIfAuthenticated } from "@/components/auth/RedirectIfAuthenticated";
import { Toaster, TooltipProvider } from "@/components/ui";
import { RadixDirection } from "@/components/ui/RadixDirection";
import { RouteFallback } from "@/components/RouteFallback";
import { useVisitorLanding } from "@/components/landing/visitorLanding";

// Every route is split out, so the first paint ships the shell and one page
// instead of the entire application.
const Home = lazy(() => import("@/pages/Home").then((m) => ({ default: m.Home })));
const Landing = lazy(() => import("@/pages/Landing").then((m) => ({ default: m.Landing })));
const Explore = lazy(() => import("@/pages/Explore").then((m) => ({ default: m.Explore })));
const StoryDetail = lazy(() =>
  import("@/pages/StoryDetail").then((m) => ({ default: m.StoryDetail }))
);
const MyStories = lazy(() => import("@/pages/MyStories").then((m) => ({ default: m.MyStories })));
const Bookmarks = lazy(() => import("@/pages/Bookmarks").then((m) => ({ default: m.Bookmarks })));
const Following = lazy(() => import("@/pages/Following").then((m) => ({ default: m.Following })));
const Write = lazy(() => import("@/pages/Write").then((m) => ({ default: m.Write })));
const ResendActivation = lazy(() =>
  import("@/pages/ResendActivation").then((m) => ({ default: m.ResendActivation }))
);
const PrivateProfile = lazy(() =>
  import("@/pages/PrivateProfile").then((m) => ({ default: m.PrivateProfile }))
);
const PublicProfile = lazy(() =>
  import("@/pages/PublicProfile").then((m) => ({ default: m.PublicProfile }))
);
const Settings = lazy(() => import("@/pages/Settings").then((m) => ({ default: m.Settings })));
const Help = lazy(() => import("@/pages/Help").then((m) => ({ default: m.Help })));
const Search = lazy(() => import("@/pages/Search").then((m) => ({ default: m.Search })));
const Privacy = lazy(() => import("@/pages/Privacy").then((m) => ({ default: m.Privacy })));
const NotFound = lazy(() => import("@/pages/NotFound").then((m) => ({ default: m.NotFound })));
const FollowRequired = lazy(() =>
  import("@/pages/FollowRequired").then((m) => ({ default: m.FollowRequired }))
);
const Login = lazy(() => import("@/pages/Login").then((m) => ({ default: m.Login })));
const SignUp = lazy(() => import("@/pages/SignUp").then((m) => ({ default: m.SignUp })));
const ForgotPassword = lazy(() =>
  import("@/pages/ForgotPassword").then((m) => ({ default: m.ForgotPassword }))
);
const ResetPassword = lazy(() =>
  import("@/pages/ResetPassword").then((m) => ({ default: m.ResetPassword }))
);
const ActivateAccount = lazy(() =>
  import("@/pages/ActivateAccount").then((m) => ({ default: m.ActivateAccount }))
);
const ConfirmEmailChange = lazy(() =>
  import("@/pages/ConfirmEmailChange").then((m) => ({ default: m.ConfirmEmailChange }))
);

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Zero, deliberately. Every list here reflects something the reader just
      // did — saved, followed, published — so arriving at a page must show the
      // result of that action, not a cached snapshot of the state before it.
      // Cached data still renders instantly; the refetch only replaces it.
      staleTime: 0,
      refetchOnWindowFocus: true,
      retry: 1,
    },
  },
});

/**
 * The root serves two different pages. A signed-out stranger gets the visitor
 * page; everyone else gets their feed. One URL, no redirect — a marketing path
 * like `/welcome` would mean every link anyone shares to the site itself lands
 * on the feed instead of the introduction.
 */
function RootRoute() {
  return useVisitorLanding() ? <Landing /> : <Home />;
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <RadixDirection>
        <TooltipProvider>
          <BrowserRouter>
            <Suspense fallback={<RouteFallback />}>
              <Routes>
                <Route element={<AppLayout />}>
                  <Route path="/" element={<RootRoute />} />
                  {/* The feed's own address, for visitors whose root is the
                      landing page. Members can use it too; it is the same page. */}
                  <Route path="/stories" element={<Home />} />
                  <Route path="/explore" element={<Explore />} />
                  <Route path="/story/:slug" element={<StoryDetail />} />
                  <Route path="/help" element={<Help />} />
                  <Route path="/search" element={<Search />} />
                  <Route path="/privacy" element={<Privacy />} />
                  <Route element={<RequireAuth />}>
                    <Route path="/my-stories" element={<MyStories />} />
                    <Route path="/saved" element={<Bookmarks />} />
                    <Route path="/following" element={<Following />} />
                    <Route path="/profile" element={<PrivateProfile />} />
                    <Route path="/write" element={<Write />} />
                    <Route path="/write/:slug" element={<Write />} />
                    <Route path="/settings" element={<Settings />} />
                  </Route>
                  <Route path="/follow-required" element={<FollowRequired />} />
                  <Route path="/:username" element={<PublicProfile />} />
                  <Route path="*" element={<NotFound />} />
                </Route>

                <Route element={<RedirectIfAuthenticated />}>
                  <Route path="/login" element={<Login />} />
                  <Route path="/signup" element={<SignUp />} />
                  <Route path="/forgot-password" element={<ForgotPassword />} />
                  <Route path="/resend-activation" element={<ResendActivation />} />
                  <Route path="/reset-password/:uid/:token" element={<ResetPassword />} />
                </Route>

                <Route path="/activate/:uid/:token" element={<ActivateAccount />} />
                <Route path="/confirm-email/:uid/:token" element={<ConfirmEmailChange />} />
              </Routes>
            </Suspense>
            <Toaster />
          </BrowserRouter>
        </TooltipProvider>
      </RadixDirection>
    </QueryClientProvider>
  );
}
