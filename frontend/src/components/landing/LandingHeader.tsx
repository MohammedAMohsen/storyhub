import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Languages, Moon, Sun } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/cn";
import { Logo, LogoMark } from "@/components/ui";
import { useThemeStore } from "@/store/themeStore";

const LIFT_AT = 24;

/**
 * The visitor page's own header — the application rail is navigation for a
 * member, and showing a stranger seven doors they cannot open is not a welcome.
 *
 * It carries no logo while it is over the hero, because the hero is already
 * showing the wordmark at full size two lines below it. The logo fades in as
 * that wordmark scrolls away, so the mark is on screen exactly once at any
 * moment — and the header never has to render dark ink on the deep plane.
 */
export function LandingHeader() {
  const { t, i18n } = useTranslation();
  const [lifted, setLifted] = useState(false);
  const resolved = useThemeStore((s) => s.resolved);
  const toggleTheme = useThemeStore((s) => s.toggle);

  useEffect(() => {
    const onScroll = () => setLifted(window.scrollY > LIFT_AT);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const nextLanguage = i18n.resolvedLanguage === "ar" ? "en" : "ar";

  // One set of colours over the deep plane, another over the page.
  const quiet = lifted
    ? "text-ink-secondary hover:bg-surface-subtle hover:text-ink"
    : "text-on-panel/70 hover:bg-on-panel/10 hover:text-on-panel";

  return (
    <header
      className={cn(
        "fixed inset-x-0 top-0 z-[var(--z-header)] transition-colors duration-300 ease-out",
        lifted && "border-b border-border bg-surface/80 backdrop-blur-xl"
      )}
    >
      <div className="mx-auto flex h-16 w-full max-w-[1200px] items-center justify-between gap-3 px-4 md:px-8">
        {/* Already on the landing page, so "home" means the top of it. The
            router would otherwise treat a link to the current address as a
            no-op and nothing would happen. */}
        <Link
          to="/"
          aria-label="StoryHub"
          onClick={(event) => {
            event.preventDefault();
            window.scrollTo({ top: 0, behavior: "smooth" });
          }}
          className={cn(
            "shrink-0 transition-opacity duration-300 ease-out",
            lifted ? "opacity-100" : "pointer-events-none opacity-0"
          )}
        >
          {/* The mark alone on a phone: with Log in and Sign up both in the
              row there is no room for the wordmark once the header lifts. */}
          <LogoMark className="sm:hidden" />
          <Logo className="hidden sm:inline-flex" />
        </Link>

        {/* Nothing here may wrap: on a narrow phone the row is tight and a
            label broken over two lines is worse than a smaller gap. */}
        <div className="flex shrink-0 items-center gap-1 whitespace-nowrap sm:gap-2">
          <button
            type="button"
            onClick={() => void i18n.changeLanguage(nextLanguage)}
            aria-label={t("common.language")}
            className={cn(
              "inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-label transition-colors duration-150",
              quiet
            )}
          >
            <Languages size={16} aria-hidden="true" />
            <span className="hidden sm:inline">{nextLanguage === "ar" ? "عربي" : "EN"}</span>
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={t(resolved === "dark" ? "common.themeLight" : "common.themeDark")}
            className={cn(
              "inline-flex size-9 items-center justify-center rounded-full transition-colors duration-150",
              quiet
            )}
          >
            {resolved === "dark" ? (
              <Sun size={17} aria-hidden="true" />
            ) : (
              <Moon size={17} aria-hidden="true" />
            )}
          </button>

          {/* On every width: someone coming back on a phone wants in, not
              a sign-up button. Narrower padding there, so it and Sign up
              share the space with the two icons. */}
          <Link
            to="/login"
            className={cn(
              "inline-flex h-9 shrink-0 items-center rounded-full px-2.5 text-label transition-colors duration-150 sm:px-4",
              quiet
            )}
          >
            {t("nav.login")}
          </Link>

          <Link
            to="/signup"
            className="inline-flex h-9 shrink-0 items-center rounded-full bg-accent-solid px-4 text-label text-on-accent-solid transition-[filter,box-shadow] duration-200 hover:brightness-110 hover:shadow-[0_0_24px_-4px_var(--c-accent)]"
          >
            {t("nav.signup")}
          </Link>
        </div>
      </div>
    </header>
  );
}
