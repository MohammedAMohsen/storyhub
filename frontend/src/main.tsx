import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

// Self-hosted, so first paint never waits on a third-party font request.
import "@fontsource/be-vietnam-pro/400.css";
import "@fontsource/be-vietnam-pro/600.css";
import "@fontsource-variable/plus-jakarta-sans";
import "@fontsource/ibm-plex-sans-arabic/400.css";
import "@fontsource/ibm-plex-sans-arabic/600.css";

import "./index.css";
import "./i18n";

// The service worker behind "install": registered at once, replaced silently
// when a deploy ships a new one (registerType: autoUpdate in vite.config.ts).
// `onNeedReload` is given, and does nothing, on purpose: without it the
// plugin reloads the page the moment the new worker takes over — which could
// be while someone is in the middle of writing. The open page keeps working
// on the bundle it already has; the next navigation gets the new one.
import { registerSW } from "virtual:pwa-register";

registerSW({ immediate: true, onNeedReload: () => {} });

import App from "./App";
import { ErrorBoundary } from "./components/ErrorBoundary";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>
);
