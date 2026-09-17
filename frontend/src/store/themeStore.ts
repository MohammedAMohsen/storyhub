import { create } from "zustand";

export type ThemeMode = "light" | "dark" | "system";
type ResolvedTheme = "light" | "dark";

const STORAGE_KEY = "storyhub-theme";
const prefersDark = () => window.matchMedia("(prefers-color-scheme: dark)").matches;

function readStoredMode(): ThemeMode {
  const stored = localStorage.getItem(STORAGE_KEY);
  return stored === "light" || stored === "dark" || stored === "system" ? stored : "system";
}

function resolve(mode: ThemeMode): ResolvedTheme {
  return mode === "system" ? (prefersDark() ? "dark" : "light") : mode;
}

function apply(resolved: ResolvedTheme) {
  document.documentElement.classList.toggle("dark", resolved === "dark");
  // Keeps the browser chrome (mobile address bar, and the installed app's
  // status and gesture bars) in step with the page. The surface colour, not
  // the canvas: those bars sit against our top bar and bottom nav, which are
  // surface coloured — a different tone read as a band under the nav.
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute("content", resolved === "dark" ? "#151b1e" : "#ffffff");
}

interface ThemeState {
  mode: ThemeMode;
  resolved: ResolvedTheme;
  setMode: (mode: ThemeMode) => void;
  toggle: () => void;
}

export const useThemeStore = create<ThemeState>((set, get) => {
  const mode = readStoredMode();
  const resolved = resolve(mode);
  apply(resolved);

  // Following the OS means reacting to it, not just reading it once at boot.
  window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => {
    if (get().mode !== "system") return;
    const next = resolve("system");
    apply(next);
    set({ resolved: next });
  });

  return {
    mode,
    resolved,
    setMode: (next) => {
      localStorage.setItem(STORAGE_KEY, next);
      const nextResolved = resolve(next);
      apply(nextResolved);
      set({ mode: next, resolved: nextResolved });
    },
    toggle: () => get().setMode(get().resolved === "dark" ? "light" : "dark"),
  };
});
