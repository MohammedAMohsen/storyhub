import { Fragment } from "react";
import { Link, useLocation } from "react-router-dom";
import { PanelLeft } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/cn";
import { useUIStore } from "@/store/uiStore";
import { useAuthStore } from "@/store/authStore";
import { Tooltip } from "@/components/ui";
import { LogoMark } from "@/components/ui/Logo";
import { NAV_ITEMS, navHref } from "./navItems";
import { feedPath, isFeedPath } from "@/lib/paths";

/**
 * Collapsing used to look choppy because the icons slid sideways while the
 * width animated and the labels appeared all at once. Here the icon sits in a
 * fixed 48px box: collapsed, the row *is* that box, so the icon lands on the
 * same x in both states and never moves. The label is simply clipped by the
 * rail's own width and fades — one layout property, one composited property.
 */
const ROW = "flex h-11 items-center overflow-hidden rounded-md transition-colors duration-150";
const ICON_BOX = "flex w-12 shrink-0 items-center justify-center";

export function Rail() {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const expanded = useUIStore((s) => s.railExpanded);
  const toggleRail = useUIStore((s) => s.toggleRail);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const items = NAV_ITEMS.filter((entry) => !entry.private || isAuthenticated);

  // Computed here rather than via NavLink's className callback: Radix Tooltip
  // clones its trigger and merges className as a string, which silently
  // destroys a function-valued className and strips the element bare.
  const home = feedPath(isAuthenticated);
  const isActive = (to: string) => (to === "/" ? isFeedPath(pathname) : pathname.startsWith(to));

  return (
    <nav
      aria-label={t("nav.primary")}
      className={cn(
        "sticky top-0 hidden h-screen shrink-0 flex-col border-e border-border bg-surface md:flex",
        "transition-[width] duration-300 ease-out",
        expanded ? "w-62" : "w-18"
      )}
    >
      <div className="flex h-16 shrink-0 items-center px-3">
        <Link to={home} aria-label="StoryHub" className={cn(ROW, "w-full")}>
          <span className={ICON_BOX}>
            <LogoMark size={24} />
          </span>
          <span
            className={cn(
              "whitespace-nowrap font-display text-[19px] font-semibold -tracking-[0.02em] text-ink transition-opacity duration-200 ease-out",
              expanded ? "opacity-100 delay-100" : "opacity-0"
            )}
          >
            StoryHub
          </span>
        </Link>
      </div>

      <ul className="flex flex-1 flex-col gap-1 overflow-y-auto overflow-x-hidden px-3">
        {items.map((entry, index) => {
          const { to, icon: Icon, labelKey } = entry;
          const previous = items[index - 1];
          const startsGroup = previous !== undefined && previous.group !== entry.group;
          const active = isActive(to);

          const link = (
            <Link
              to={navHref(entry, isAuthenticated)}
              // Collapsed, the visible label is clipped to zero width, which is
              // not a dependable accessible name — so it is stated outright.
              aria-label={expanded ? undefined : t(labelKey)}
              aria-current={active ? "page" : undefined}
              className={cn(
                ROW,
                "w-full text-body-sm",
                active
                  ? "bg-accent-subtle font-semibold text-accent-on-subtle"
                  : "text-ink-muted hover:bg-surface-subtle hover:text-ink"
              )}
            >
              <span className={ICON_BOX}>
                <Icon size={19} aria-hidden="true" />
              </span>
              <span
                className={cn(
                  "truncate whitespace-nowrap transition-opacity duration-200 ease-out",
                  expanded ? "opacity-100 delay-100" : "opacity-0"
                )}
              >
                {t(labelKey)}
              </span>
            </Link>
          );

          return (
            <Fragment key={to}>
              {startsGroup && (
                <li aria-hidden="true" className="my-1.5 px-1">
                  <span className="block h-px bg-border" />
                </li>
              )}
              <li>
                {expanded ? (
                  link
                ) : (
                  <Tooltip content={t(labelKey)} side="right">
                    {link}
                  </Tooltip>
                )}
              </li>
            </Fragment>
          );
        })}
      </ul>

      <div className="p-3">
        <button
          type="button"
          onClick={toggleRail}
          aria-label={expanded ? t("nav.collapseMenu") : t("nav.expandMenu")}
          aria-expanded={expanded}
          className={cn(ROW, "w-full text-body-sm text-ink-muted hover:bg-surface-subtle hover:text-ink")}
        >
          <span className={ICON_BOX}>
            <PanelLeft size={18} aria-hidden="true" className="rtl:rotate-180" />
          </span>
          <span
            className={cn(
              "truncate whitespace-nowrap transition-opacity duration-200 ease-out",
              expanded ? "opacity-100 delay-100" : "opacity-0"
            )}
          >
            {expanded ? t("nav.collapseMenu") : t("nav.expandMenu")}
          </span>
        </button>
      </div>
    </nav>
  );
}
