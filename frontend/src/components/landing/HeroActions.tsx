import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/cn";

/**
 * The sentence under the headline and the two buttons.
 *
 * Present in the DOM from the first paint — only its opacity waits — so the
 * buttons are focusable by keyboard before the headline has finished
 * performing. Its own file, and not the hero's, because the loading fallback
 * renders it too: the height of this block (which depends on how the
 * subtitle wraps in the current language) is part of what decides where the
 * caret above it sits.
 */
export function HeroActions({ revealed }: { revealed: boolean }) {
  const { t } = useTranslation();
  return (
    <div
      className={cn(
        "transition-[opacity,transform] duration-700 ease-out",
        revealed ? "translate-y-0 opacity-100" : "translate-y-3 opacity-0"
      )}
    >
      <p className="mx-auto mt-10 max-w-[44ch] text-body text-on-panel/65">
        {t("landing.hero.subtitle")}
      </p>

      <div className="mt-10 flex flex-wrap items-center justify-center gap-3">
        <Link
          to="/signup"
          className="inline-flex h-12 items-center rounded-full bg-accent-solid px-7 text-body font-semibold text-on-accent-solid transition-[filter,box-shadow] duration-200 hover:brightness-110 hover:shadow-[0_0_32px_-6px_var(--c-panel-accent)]"
        >
          {t("landing.hero.primary")}
        </Link>
        <Link
          to="/stories"
          className="inline-flex h-12 items-center rounded-full border border-on-panel/25 px-7 text-body text-on-panel/80 transition-colors duration-200 hover:border-on-panel/45 hover:bg-on-panel/5 hover:text-on-panel"
        >
          {t("landing.hero.secondary")}
        </Link>
      </div>
    </div>
  );
}
