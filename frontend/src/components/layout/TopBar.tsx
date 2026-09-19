import { useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import {
  Bell,
  Download,
  HelpCircle,
  Languages,
  LogIn,
  LogOut,
  Monitor,
  Moon,
  PenLine,
  Search,
  Settings,
  Sun,
  User,
  UserPlus,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import {
  Avatar,
  IconButton,
  Menu,
  MenuContent,
  MenuItem,
  MenuSeparator,
  MenuChoice,
  MenuTrigger,
} from "@/components/ui";
import { LogoMark } from "@/components/ui/Logo";
import { useAuthStore } from "@/store/authStore";
import { useUIStore } from "@/store/uiStore";
import { useThemeStore, type ThemeMode } from "@/store/themeStore";
import { useInstallStore } from "@/store/installStore";
import { useNotificationsCount } from "@/hooks/useNotifications";
import { fullLogout } from "@/lib/auth";
import { feedPath } from "@/lib/paths";
import { SUPPORTED_LANGUAGES } from "@/i18n";

const THEME_OPTIONS: { mode: ThemeMode; icon: typeof Sun; labelKey: string }[] = [
  { mode: "light", icon: Sun, labelKey: "common.themeLight" },
  { mode: "dark", icon: Moon, labelKey: "common.themeDark" },
  { mode: "system", icon: Monitor, labelKey: "common.themeSystem" },
];

const LANGUAGE_LABELS: Record<string, string> = { en: "English", ar: "العربية" };

/**
 * Search anchors the start, the actions cluster anchors the end, and the middle
 * is deliberately empty. Writing sits here with the other global actions rather
 * than in the rail, so every way to act on the app is in one place.
 */
export function TopBar() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { isAuthenticated, user } = useAuthStore();
  const { pathname } = useLocation();
  const writing = pathname === "/write" || pathname.startsWith("/write/");
  const setNotifications = useUIStore((s) => s.setNotifications);
  const themeMode = useThemeStore((s) => s.mode);
  const setThemeMode = useThemeStore((s) => s.setMode);
  const { data: unread } = useNotificationsCount();
  const installAvailable = useInstallStore((s) => s.available);
  const installHint = useInstallStore((s) => s.hintDue);
  const install = useInstallStore((s) => s.install);
  const menuOpened = useInstallStore((s) => s.menuOpened);
  const [query, setQuery] = useState(searchParams.get("q") ?? searchParams.get("search") ?? "");

  const activeLanguage = i18n.resolvedLanguage ?? "en";
  const activeTheme = THEME_OPTIONS.find((option) => option.mode === themeMode);

  // Search has its own page — stories and people — rather than filtering the
  // feed. An empty submit goes home.
  function submitSearch(event: FormEvent) {
    event.preventDefault();
    const term = query.trim();
    if (!term) {
      navigate(feedPath(isAuthenticated));
      return;
    }
    navigate({ pathname: "/search", search: new URLSearchParams({ q: term }).toString() });
  }

  return (
    <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-border bg-surface px-4 md:bg-surface/85 md:px-6 md:backdrop-blur-md">
      <Link to={feedPath(isAuthenticated)} aria-label="StoryHub" className="shrink-0 md:hidden">
        <LogoMark size={22} />
      </Link>

      <form onSubmit={submitSearch} className="relative w-full max-w-xs md:max-w-sm">
        <Search
          size={16}
          aria-hidden="true"
          className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-ink-muted"
        />
        <input
          // `auto` only once there is text to read a direction from. Empty,
          // Chrome resolved it to LTR while the page was RTL: the start
          // padding went to the left and the Arabic placeholder slid under
          // the icon on the right — visible only where the field is narrow.
          dir={query ? "auto" : undefined}
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={t("common.searchPlaceholder")}
          aria-label={t("common.search")}
          className="h-9 w-full rounded-full border border-transparent bg-surface-subtle ps-9 pe-3 text-body-sm text-ink placeholder:text-ink-muted transition-colors duration-150 hover:border-border focus:bg-surface focus-visible:border-accent"
        />
      </form>

      {/* Three controls, one height, one gap. The imbalance was never
          alignment — they measure identically — but visual weight: a bare
          label beside a bare icon beside a solid circle. */}
      <div className="ms-auto flex shrink-0 items-center gap-3">
        <Link
          to={isAuthenticated ? "/write" : "/login"}
          className="group hidden h-9 items-center gap-2 rounded-full border border-border/70 bg-surface-subtle/60 px-3.5 text-body-sm text-ink-secondary backdrop-blur-sm transition-[background-color,color,border-color,transform] duration-150 hover:border-border-strong hover:bg-surface-subtle hover:text-ink active:scale-[0.97] sm:inline-flex"
        >
          <PenLine
            size={18}
            aria-hidden="true"
            className="transition-transform duration-200 group-hover:-rotate-12"
          />
          {t("nav.write")}
        </Link>

        {/* The same action on a phone: an icon where the label would not
            fit, in the same spot. Hidden while already writing — there it
            would only point at the page you are on. */}
        {!writing && (
          <Link
            to={isAuthenticated ? "/write" : "/login"}
            aria-label={t("nav.write")}
            className="flex size-9 items-center justify-center rounded-full text-ink-secondary transition-colors duration-150 hover:bg-surface-subtle hover:text-ink active:scale-[0.97] sm:hidden"
          >
            <PenLine size={20} aria-hidden="true" />
          </Link>
        )}

        {isAuthenticated && (
          <div className="relative">
            <IconButton
              label={t("notifications.title")}
              className="size-9"
              onClick={() => setNotifications(true)}
            >
              <Bell size={18} aria-hidden="true" />
            </IconButton>
            {!!unread && (
              <span className="pointer-events-none absolute -top-0.5 end-0 flex min-w-4 items-center justify-center rounded-full bg-accent-solid px-1 text-[10px] font-semibold text-on-accent-solid">
                {unread > 9 ? "9+" : unread}
              </span>
            )}
          </div>
        )}

        {/* One trigger in both states, so the header does not rearrange itself
            the moment someone signs in. */}
        <Menu onOpenChange={(open) => open && menuOpened()}>
          <MenuTrigger
            aria-label={t("nav.settings")}
            className="relative flex size-9 items-center justify-center rounded-full transition-transform duration-150 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            <Avatar
              src={isAuthenticated ? user?.avatar : null}
              name={isAuthenticated ? user?.full_name : null}
              size="md"
              className="size-9"
            />
            {/* "Something in here": the install row's colours, at the corner,
                until the menu has been opened once. */}
            {installHint && <span aria-hidden="true" className="install-hint" />}
          </MenuTrigger>

          <MenuContent className="w-64">
            {isAuthenticated && (
              <>
                <div className="flex min-w-0 items-center gap-2.5 px-3 py-2">
                  <Avatar src={user?.avatar} name={user?.full_name} size="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-body-sm font-semibold text-ink">
                      <bdi>{user?.full_name}</bdi>
                    </p>
                    <p className="truncate text-caption text-ink-muted">{user?.email}</p>
                  </div>
                </div>
                <MenuSeparator />
                <MenuItem onSelect={() => navigate("/profile")}>
                  <User size={16} aria-hidden="true" />
                  {t("nav.profile")}
                </MenuItem>
                <MenuItem onSelect={() => navigate("/settings")}>
                  <Settings size={16} aria-hidden="true" />
                  {t("nav.settings")}
                </MenuItem>
                <MenuSeparator />
              </>
            )}

            <MenuChoice
              label={
                <>
                  {activeTheme ? (
                    <activeTheme.icon size={16} aria-hidden="true" />
                  ) : (
                    <Monitor size={16} aria-hidden="true" />
                  )}
                  {t("common.theme")}
                </>
              }
              value={themeMode}
              onChange={setThemeMode}
              options={THEME_OPTIONS.map(({ mode, icon, labelKey }) => ({
                value: mode,
                label: t(labelKey),
                icon,
              }))}
            />

            <MenuChoice
              label={
                <>
                  <Languages size={16} aria-hidden="true" />
                  {t("common.language")}
                </>
              }
              value={activeLanguage}
              onChange={(language: string) => void i18n.changeLanguage(language)}
              options={SUPPORTED_LANGUAGES.map((language) => ({
                value: language,
                label: LANGUAGE_LABELS[language],
              }))}
            />

            {/* The rail carries Help from `md` up; below that there is no rail,
                and this menu is the only place it fits — in both states. Same
                breakpoint as the rail, so exactly one of the two shows it. */}
            <MenuItem onSelect={() => navigate("/help")} className="md:hidden">
              <HelpCircle size={16} aria-hidden="true" />
              {t("nav.help")}
            </MenuItem>

            {/* The standing way in, for whoever waved the card away: shown
                only while the device can install and has not. */}
            {installAvailable && (
              <MenuItem onSelect={() => void install()} className="install-glow">
                <Download size={16} aria-hidden="true" />
                {t("install.menu")}
              </MenuItem>
            )}

            <MenuSeparator />

            {isAuthenticated ? (
              <MenuItem
                danger
                onSelect={() => {
                  // Leave first, sign out second. Clearing the session while
                  // still on a member's page made the root turn into the
                  // landing page (or the guard bounce through /login) for a
                  // frame before the feed appeared.
                  navigate(feedPath(false), { replace: true });
                  void fullLogout();
                }}
              >
                <LogOut size={16} aria-hidden="true" />
                {t("nav.logout")}
              </MenuItem>
            ) : (
              <>
                <MenuItem onSelect={() => navigate("/login")}>
                  <LogIn size={16} aria-hidden="true" />
                  {t("nav.login")}
                </MenuItem>
                <MenuItem onSelect={() => navigate("/signup")}>
                  <UserPlus size={16} aria-hidden="true" />
                  {t("nav.signup")}
                </MenuItem>
              </>
            )}
          </MenuContent>
        </Menu>
      </div>
    </header>
  );
}
