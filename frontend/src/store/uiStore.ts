import { create } from "zustand";

const RAIL_KEY = "storyhub-rail-expanded";

interface UIState {
  /** Desktop navigation rail: icons only, or icons with labels. */
  railExpanded: boolean;
  mobileSearchOpen: boolean;
  notificationsOpen: boolean;
  toggleRail: () => void;
  setMobileSearch: (open: boolean) => void;
  setNotifications: (open: boolean) => void;
}

export const useUIStore = create<UIState>((set, get) => ({
  railExpanded: localStorage.getItem(RAIL_KEY) === "true",
  mobileSearchOpen: false,
  notificationsOpen: false,
  toggleRail: () => {
    const next = !get().railExpanded;
    localStorage.setItem(RAIL_KEY, String(next));
    set({ railExpanded: next });
  },
  setMobileSearch: (open) => set({ mobileSearchOpen: open }),
  setNotifications: (open) => set({ notificationsOpen: open }),
}));
