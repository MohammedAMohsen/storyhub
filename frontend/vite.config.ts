import { fileURLToPath, URL } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    // Installable: a manifest and a service worker. The worker exists for the
    // install criteria and for a faster second load of the hashed bundles —
    // not for reading offline, which a site of other people's new stories
    // cannot honestly promise.
    VitePWA({
      // "prompt": a new worker waits until the reader accepts it from the
      // update toast (lib/updates.ts); "autoUpdate" would take over — and
      // reload — on its own.
      registerType: "prompt",
      // Not og-image.jpg: messengers fetch it, the app never does.
      includeAssets: ["favicon.svg", "favicon-32.png", "apple-touch-icon.png"],
      manifest: {
        name: "StoryHub",
        short_name: "StoryHub",
        description: "A quiet place to write true stories and read other people's.",
        id: "/",
        start_url: "/",
        scope: "/",
        display: "standalone",
        // The splash is the deep plane; the bars the system paints around the
        // running app take the surface colour, like our own top bar and
        // bottom nav (the page's meta theme-color, which the app keeps in step
        // with the theme, takes over once it has loaded).
        background_color: "#0d1113",
        theme_color: "#151b1e",
        lang: "en",
        categories: ["social", "books", "news"],
        icons: [
          { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
          { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
          { src: "/icon-512-maskable.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
      },
      workbox: {
        globPatterns: ["**/*.{js,css,svg,png,jpg,woff2}"],
        // index.html is deliberately not precached, and there is no navigate
        // fallback: pages come from the network, always. Django writes a
        // per-page <head> into that file, and a deploy must reach everyone
        // at once. The runtime rule below keeps a copy only as the answer
        // for a request that fails.
        globIgnores: ["**/index.html", "**/og-image.jpg"],
        navigateFallback: null,
        runtimeCaching: [
          {
            urlPattern: ({ request }) => request.mode === "navigate",
            handler: "NetworkFirst",
            options: { cacheName: "pages", networkTimeoutSeconds: 4, expiration: { maxEntries: 30 } },
          },
          {
            urlPattern: ({ url }) => url.pathname.startsWith("/media/"),
            handler: "StaleWhileRevalidate",
            options: {
              cacheName: "media",
              expiration: { maxEntries: 200, maxAgeSeconds: 30 * 24 * 60 * 60 },
            },
          },
        ],
        // /api and /auth match nothing above, so they are never cached.
      },
      // Manifest and worker in `npm run dev` too, or Chromium never fires
      // beforeinstallprompt on localhost and the install card cannot be
      // seen before a deploy. `type: module` is what the dev worker needs.
      // suppressWarnings: in dev nothing is bundled, so the precache glob
      // matches no files — expected, and the warning said so on every start.
      devOptions: { enabled: true, type: "module", suppressWarnings: true },
    }),
  ],
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
});
