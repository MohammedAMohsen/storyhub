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

// The service worker behind "install", and the offer of a newer build when
// one is deployed (see lib/updates.ts).
import { watchForUpdates } from "./lib/updates";

watchForUpdates();

import App from "./App";
import { ErrorBoundary } from "./components/ErrorBoundary";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>
);
