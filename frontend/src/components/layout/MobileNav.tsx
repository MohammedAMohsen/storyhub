import { NavLink, useNavigate } from "react-router-dom";
import { PenLine } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/cn";
import { useAuthStore } from "@/store/authStore";
import { NAV_ITEMS, navHref } from "./navItems";

/**
 * Every tab is a destination. Writing is an action, so it floats above the bar
 * instead of taking a tab slot — which is what previously left My Stories with
 * nowhere to live on a phone.
 */
export function MobileNav() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);

  const items = NAV_ITEMS.filter((item) => item.mobile && (!item.private || isAuthenticated));

  return (
    <>
      <button
        type="button"
        onClick={() => navigate(isAuthenticated ? "/write" : "/login")}
        aria-label={t("nav.write")}
        className="fixed bottom-20 end-4 z-30 flex size-12 items-center justify-center rounded-full bg-accent-solid text-on-accent-solid shadow-lg transition-transform duration-150 active:scale-95 md:hidden"
        style={{ marginBottom: "env(safe-area-inset-bottom)" }}
      >
        <PenLine size={20} aria-hidden="true" />
      </button>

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
