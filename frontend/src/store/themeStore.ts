import { useEffect } from "react";
import { create } from "zustand";

export type ThemeMode = "light" | "dark" | "system";
type ResolvedTheme = "light" | "dark";

/** What the browser's own bars (and the installed app's status and gesture
    bars) sit against: the surface, on every application page with a top bar
    and a bottom nav; the bare canvas on the sign-in pages, which have
    neither; the deep panel on the visitor page, whose header is transparent
    over it. A bar in the wrong tone reads as a line. Each layout declares
    its own with `useChrome`. */
export type Chrome = "surface" | "canvas" | "panel";
const CHROME_COLOR: Record<Chrome, Record<ResolvedTheme, string>> = {
  surface: { light: "#ffffff", dark: "#151b1e" },
  canvas: { light: "#f2f5f6", dark: "#0d1113" },
  panel: { light: "#17272b", dark: "#070e10" },
};

const STORAGE_KEY = "storyhub-theme";
const prefersDark = () => window.matchMedia("(prefers-color-scheme: dark)").matches;

function readStoredMode(): ThemeMode {
  const stored = localStorage.getItem(STORAGE_KEY);
  return stored === "light" || stored === "dark" || stored === "system" ? stored : "system";
}

function resolve(mode: ThemeMode): ResolvedTheme {
  return mode === "system" ? (prefersDark() ? "dark" : "light") : mode;
}

function apply(resolved: ResolvedTheme, chrome: Chrome) {
  document.documentElement.classList.toggle("dark", resolved === "dark");
  // Keeps the browser chrome (mobile address bar, and the installed app's
  // status and gesture bars) in step with what is under them.
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute("content", CHROME_COLOR[chrome][resolved]);
}

interface ThemeState {
  mode: ThemeMode;
  resolved: ResolvedTheme;
  chrome: Chrome;
  setMode: (mode: ThemeMode) => void;
  toggle: () => void;
  setChrome: (chrome: Chrome) => void;
}

export const useThemeStore = create<ThemeState>((set, get) => {
  const mode = readStoredMode();
  const resolved = resolve(mode);
  apply(resolved, "surface");

  // Following the OS means reacting to it, not just reading it once at boot.
  window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => {
    if (get().mode !== "system") return;
    const next = resolve("system");
    apply(next, get().chrome);
    set({ resolved: next });
  });

  return {
    mode,
    resolved,
    chrome: "surface",
    setMode: (next) => {
      localStorage.setItem(STORAGE_KEY, next);
      const nextResolved = resolve(next);
      apply(nextResolved, get().chrome);
      set({ mode: next, resolved: nextResolved });
    },
    toggle: () => get().setMode(get().resolved === "dark" ? "light" : "dark"),
    setChrome: (chrome) => {
      apply(get().resolved, chrome);
      set({ chrome });
    },
  };
});

/** Declared by a layout for as long as it is mounted; the next layout
    declares its own. */
export function useChrome(chrome: Chrome) {
  const setChrome = useThemeStore((s) => s.setChrome);
  useEffect(() => {
    setChrome(chrome);
  }, [chrome, setChrome]);
}
