import { registerSW } from "virtual:pwa-register";
import { toast } from "sonner";
import i18n from "@/i18n";

/** How often an open page asks the server whether a newer build exists. */
const CHECK_EVERY_MS = 60 * 60 * 1000;

/**
 * Registers the service worker and keeps the page current.
 *
 * In a browser tab people reload; in the installed app there is no reload
 * button, and Android keeps the page alive for days — so readers stayed on
 * the build they installed until they removed the app. Now a new build is
 * offered, never forced: when the worker has fetched it, a toast says so,
 * with one button that applies it and reloads. Nothing reloads on its own,
 * so nobody loses a half-written story.
 *
 * The check runs on registration, every hour, and each time the app comes
 * back to the foreground — the moment an installed app is most likely to be
 * stale.
 */
export function watchForUpdates() {
  const update = registerSW({
    immediate: true,
    onNeedRefresh() {
      toast(i18n.t("pwa.updateReady"), {
        id: "pwa-update",
        duration: Infinity,
        action: {
          label: i18n.t("pwa.updateNow"),
          onClick: () => void update(true),
        },
      });
    },
    onRegisteredSW(_url, registration) {
      if (!registration) return;
      const check = () => void registration.update();
      window.setInterval(check, CHECK_EVERY_MS);
      document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "visible") check();
      });
    },
  });
}
