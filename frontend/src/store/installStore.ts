import { create } from "zustand";

/**
 * Everything the app knows about being installed on the reader's device.
 *
 * Three platforms, three truths:
 * - Chromium on Android and desktop fires `beforeinstallprompt` when the site
 *   qualifies. We keep that event and call `prompt()` on it from our own
 *   button; the system's install sheet then opens. Chromium does not fire it
 *   when the app is already installed, which is also how we learn that.
 * - Safari on iPhone and iPad has no event and no API: installing is Share →
 *   "Add to Home Screen", by hand. All we can do is show the two steps.
 * - Opened *as* the installed app, `display-mode: standalone` matches, and
 *   nothing about installing should ever appear.
 *
 * The card is deliberately persistent — the owner wants readers nudged
 * towards the app — so the dismissal is a schedule, not a switch: each "not
 * now" hides it for longer than the last (3, 7, 14, then 30 days) and never
 * for good. Installing, or being installed, ends it.
 */

const KEY = "storyhub-install";
const BACKOFF_DAYS = [3, 7, 14, 30];
const DAY = 24 * 60 * 60 * 1000;

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

interface Persisted {
  /** Times the card was waved away; picks the next backoff. */
  dismissals: number;
  /** Epoch ms before which the card stays hidden. */
  snoozedUntil: number;
  /** Set when the app was installed from here, or seen running installed. */
  installed: boolean;
  /** The menu was opened once, so the dot on its button has done its job. */
  hintSeen: boolean;
}

function load(): Persisted {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return { dismissals: 0, snoozedUntil: 0, installed: false, hintSeen: false, ...JSON.parse(raw) };
  } catch {
    /* private mode, blocked storage: behave as a first visit */
  }
  return { dismissals: 0, snoozedUntil: 0, installed: false, hintSeen: false };
}

function save(state: Persisted) {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* nothing to do: the card will simply come back next visit */
  }
}

function runningStandalone(): boolean {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    // Safari's own flag for a home-screen app.
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

function isIOS(): boolean {
  const ua = navigator.userAgent;
  const iPadOS = navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1;
  return /iPhone|iPad|iPod/.test(ua) || iPadOS;
}

export type InstallMethod = "prompt" | "ios" | "none";

interface InstallState {
  /** How this device installs: the system sheet, iOS instructions, or not at all. */
  method: InstallMethod;
  /** True while there is something to offer: installable and not installed. */
  available: boolean;
  /** The card's own visibility: available, and not snoozed. */
  cardDue: boolean;
  /** The iOS instructions sheet, opened from the card or the menu. */
  iosSheetOpen: boolean;
  /** A dot on the menu button says the menu holds the install row — until
      the menu has been opened once. */
  hintDue: boolean;
  install: () => Promise<void>;
  dismissCard: () => void;
  openIosSheet: (open: boolean) => void;
  menuOpened: () => void;
}

let deferredPrompt: BeforeInstallPromptEvent | null = null;

export const useInstallStore = create<InstallState>((set, get) => {
  const persisted = load();
  const standalone = runningStandalone();
  if (standalone && !persisted.installed) {
    persisted.installed = true;
    save(persisted);
  }

  // Development only: `?install=ios`, `?install=android` or `?install=reset`
  // on any page forces that platform's view (or clears the snooze), so the
  // card and the iOS sheet can be reviewed on a laptop. Stripped from the
  // production bundle with the DEV flag.
  const preview = import.meta.env.DEV ? new URLSearchParams(location.search).get("install") : null;
  if (preview === "reset") {
    save({ dismissals: 0, snoozedUntil: 0, installed: false, hintSeen: false });
    Object.assign(persisted, load());
  }

  const ios = (isIOS() && !standalone) || preview === "ios";
  const installed = persisted.installed || standalone;

  function due(): boolean {
    return get().available && Date.now() >= load().snoozedUntil;
  }

  // Chromium: the event arrives some time after load, once the manifest and
  // service worker have been checked. Until then the method is "none".
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    deferredPrompt = event as BeforeInstallPromptEvent;
    // Chromium fires this only while the app is *not* installed — so if we
    // remembered an install (since removed by the reader), that memory is
    // stale, and the offer is open again.
    if (load().installed) save({ ...load(), installed: false });
    set({ method: "prompt", available: true });
    set({ cardDue: due(), hintDue: !load().hintSeen });
  });

  window.addEventListener("appinstalled", () => {
    deferredPrompt = null;
    save({ ...load(), installed: true });
    set({ available: false, cardDue: false, hintDue: false, method: "none" });
  });

  const initialAvailable = (ios || preview === "android") && !installed;
  return {
    method: !installed && ios ? "ios" : initialAvailable ? "prompt" : "none",
    available: initialAvailable,
    cardDue: initialAvailable && Date.now() >= persisted.snoozedUntil,
    hintDue: initialAvailable && !persisted.hintSeen,
    iosSheetOpen: false,

    install: async () => {
      if (get().method === "ios") {
        // The steps are on screen; the card has done its job for now.
        set({ iosSheetOpen: true });
        get().dismissCard();
        return;
      }
      if (!deferredPrompt) return;
      const event = deferredPrompt;
      deferredPrompt = null;
      await event.prompt();
      const { outcome } = await event.userChoice;
      if (outcome === "accepted") {
        save({ ...load(), installed: true });
        set({ available: false, cardDue: false, hintDue: false, method: "none" });
      } else {
        // The system sheet was refused: same as waving the card away.
        get().dismissCard();
        // Chromium will not fire the event again this page load.
        set({ method: "none", available: false });
      }
    },

    dismissCard: () => {
      const state = load();
      const days = BACKOFF_DAYS[Math.min(state.dismissals, BACKOFF_DAYS.length - 1)];
      save({ ...state, dismissals: state.dismissals + 1, snoozedUntil: Date.now() + days * DAY });
      set({ cardDue: false });
    },

    openIosSheet: (open) => set({ iosSheetOpen: open }),

    menuOpened: () => {
      // The menu shows the install row itself; a card sliding in over an
      // open menu would be two invitations at once. Not persisted — the
      // card is due again on the next visit.
      set({ cardDue: false });
      if (!get().hintDue) return;
      save({ ...load(), hintSeen: true });
      set({ hintDue: false });
    },
  };
});
