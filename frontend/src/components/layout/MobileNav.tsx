import { NavLink } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/cn";
import { useAuthStore } from "@/store/authStore";
import { NAV_ITEMS, navHref } from "./navItems";

/**
 * Every tab is a destination, and only destinations live here. Writing is an
 * action, and its place is the top bar — the same place it has on a wide
 * screen — as an icon beside the bell. A floating button used to sit over
 * every page instead, and on a phone it covered whatever was in the corner:
 * the editor's toolbar, a settings form's Save, the last lines of a story.
 */
export function MobileNav() {
  const { t } = useTranslation();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);

  const items = NAV_ITEMS.filter((item) => item.mobile && (!item.private || isAuthenticated));

  return (
    <>
      <nav
        aria-label={t("nav.primary")}
        style={{ zIndex: "var(--z-header)" }}
        className="fixed inset-x-0 bottom-0 flex items-stretch border-t border-border bg-surface pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        {items.map((item) => (
          <NavLink
            key={item.to}
            to={navHref(item, isAuthenticated)}
            end={item.to === "/"}
            className={({ isActive }) =>
              cn(
                "flex flex-1 flex-col items-center gap-1 py-2.5 text-[11px] transition-colors duration-150",
                isActive ? "text-accent" : "text-ink-muted"
              )
            }
          >
            <item.icon size={20} aria-hidden="true" />
            <span className="truncate">{t(item.labelKey)}</span>
          </NavLink>
        ))}
      </nav>
    </>
  );
}
