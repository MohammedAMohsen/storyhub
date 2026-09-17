import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { HelpCircle } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Logo } from "@/components/ui/Logo";
import { useChrome } from "@/store/themeStore";
import { AuthPanel } from "./AuthPanel";
import { feedPath } from "@/lib/paths";

export function AuthLayout({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  const { t } = useTranslation();
  // No top bar here: the page starts on the bare canvas, and so do the bars.
  useChrome("canvas");

  return (
    <div className="flex min-h-screen bg-canvas text-ink">
      <div className="relative flex w-full flex-col lg:w-1/2">
        <header className="flex items-center justify-between px-6 py-6 md:px-10">
          {/* These pages only render signed out, and a visitor's home is the
              feed — the landing page is the front door, not the way back in. */}
          <Link to={feedPath(false)} aria-label="StoryHub">
            <Logo />
          </Link>
          <Link
            to="/help"
            className="inline-flex items-center gap-1.5 text-body-sm text-ink-muted transition-colors duration-150 hover:text-accent"
          >
            <HelpCircle size={16} aria-hidden="true" />
            {t("nav.help")}
          </Link>
        </header>

        <main className="flex flex-1 items-center justify-center px-5 pb-12 pt-2 md:px-10">
          {/* The card is what makes the filled inputs legible: without a raised
              surface beneath them they sit grey-on-grey against the canvas. */}
          {/* Light mode separates the card by tone (white on grey) and a soft
              shadow. Dark mode has neither to spare — eight points of tone and
              an invisible shadow — so its edge does the work instead. */}
          <div className="w-full max-w-[420px] rounded-xl border border-border bg-surface p-7 shadow-sm dark:border-border-strong dark:shadow-none sm:p-9">
            <div className="text-center">
              <h1 className="text-h2 text-ink">{title}</h1>
              {subtitle && <p className="mt-2 text-body-sm text-ink-muted">{subtitle}</p>}
            </div>

            <div className="mt-7">{children}</div>

            {footer && (
              <div className="mt-7 border-t border-border pt-5 text-center text-body-sm text-ink-muted">
                {footer}
              </div>
            )}
          </div>
        </main>
      </div>

      <AuthPanel />
    </div>
  );
}
