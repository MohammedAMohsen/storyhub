import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { OWNER_HANDLE } from "@/lib/site";
import { LandingPlane } from "./LandingPlane";
import { Reveal } from "./Reveal";

/**
 * The page ends where it began: on the deep plane, with a caret.
 *
 * The visual is a single ruled line — the first line of a page — with the
 * caret blinking at its start and a placeholder where the first word would
 * go. Nothing else. Two earlier versions put an object here (the hero's
 * sentence greyed out; then a small glass editor) and both were wrong for the
 * same reason: the closing has one job, which is to say "this is empty, and it
 * is yours", and any object on the page is something that is not empty.
 *
 * One column, centred, and pinned: `sticky bottom-0` holds it beneath the far
 * end of the sheet, so the sheet lifts away to reveal it rather than pushing
 * it into view. Full viewport height, with the footer held to the bottom, so
 * the reveal is a curtain rising on a whole screen and not on a strip. It
 * carries the same corner marks as the hero, because it is the same plane.
 */
export function ClosingSection() {
  const { t } = useTranslation();
  const year = new Date().getFullYear();

  return (
    <LandingPlane className="sticky bottom-0 z-0 min-h-[100svh]">
      <div className="mx-auto flex min-h-[100svh] w-full max-w-[1100px] flex-col px-5 pb-6 pt-24 text-center md:px-8">
        <div className="my-auto">
          {/* The first line of the visitor's page. */}
          <Reveal>
            <div
              aria-hidden="true"
              className="mx-auto flex w-full max-w-[34rem] items-end gap-2 border-b border-on-panel/20 pb-3"
            >
              <span className="animate-caret inline-block h-[1.35em] w-[3px] shrink-0 rounded-full bg-panel-accent [animation-duration:1.4s]" />
              <span className="font-display text-h3 font-medium text-on-panel/30">
                {t("landing.close.placeholder")}
              </span>
            </div>
          </Reveal>

          <Reveal delay={120}>
            <span className="mt-14 inline-flex items-center gap-2 text-label uppercase tracking-[0.18em] text-panel-accent">
              <span className="size-1.5 rounded-full bg-panel-accent" aria-hidden="true" />
              {t("landing.close.eyebrow")}
            </span>
          </Reveal>
          <Reveal delay={200}>
            <h2 className="mt-4 font-display text-h1 text-balance text-on-panel">
              {t("landing.close.title")}
            </h2>
          </Reveal>
          <Reveal delay={280}>
            <p className="mx-auto mt-4 max-w-[44ch] text-body text-pretty text-on-panel/60">
              {t("landing.close.body")}
            </p>
          </Reveal>
          <Reveal delay={360}>
            <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
              <Link
                to="/signup"
                className="inline-flex h-12 items-center rounded-full bg-accent-solid px-7 text-body font-semibold text-on-accent-solid transition-[filter,box-shadow] duration-200 hover:brightness-110 hover:shadow-[0_0_32px_-6px_var(--c-panel-accent)]"
              >
                {t("landing.close.primary")}
              </Link>
              <Link
                to="/login"
                className="inline-flex h-12 items-center rounded-full border border-on-panel/25 px-7 text-body text-on-panel/80 transition-colors duration-200 hover:border-on-panel/45 hover:bg-on-panel/5 hover:text-on-panel"
              >
                {t("nav.login")}
              </Link>
            </div>
          </Reveal>
        </div>

        <hr className="soft-rule-on-panel mt-16 w-full" />

        <footer className="grid items-center gap-4 py-6 text-center sm:grid-cols-3 sm:text-start">
          <p
            aria-hidden="true"
            className="font-display text-caption font-semibold tracking-[0.42em] text-on-panel/40"
          >
            STORYHUB
          </p>

          <nav className="flex items-center justify-center gap-6 text-body-sm text-on-panel/60">
            <Link to="/stories" className="transition-colors duration-150 hover:text-on-panel">
              {t("landing.footer.stories")}
            </Link>
            <Link to="/explore" className="transition-colors duration-150 hover:text-on-panel">
              {t("nav.explore")}
            </Link>
            <Link to="/help" className="transition-colors duration-150 hover:text-on-panel">
              {t("nav.help")}
            </Link>
            <Link to="/privacy" className="transition-colors duration-150 hover:text-on-panel">
              {t("nav.privacy")}
            </Link>
          </nav>

          {/* The one place the page names its maker: a credit in the footer,
              where people look for it, linking to a real account on the site
              rather than to anywhere else. */}
          <p className="text-caption text-on-panel/40 sm:text-end">
            © {year} StoryHub
            <span aria-hidden="true" className="mx-2">
              ·
            </span>
            {t("landing.footer.madeBy")}{" "}
            <Link
              to={`/${OWNER_HANDLE}`}
              className="text-on-panel/70 transition-colors duration-150 hover:text-on-panel"
            >
              <bdi>{t("brand.ownerName")}</bdi>
            </Link>
          </p>
        </footer>
      </div>
    </LandingPlane>
  );
}
