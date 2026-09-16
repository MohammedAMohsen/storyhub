import { useEffect, useState } from "react";
import { Share, SquarePlus, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/cn";
import { Button, IconButton, Modal } from "@/components/ui";
import { useInstallStore } from "@/store/installStore";

/** Milliseconds a reader gets with the page before the card slides in. */
const SETTLE_MS = 4000;

/**
 * The invitation to put StoryHub on the home screen.
 *
 * Two parts. The card: a strip above the phone's navigation bar, one line
 * and two buttons, that arrives after the reader has had a few seconds with
 * the page — never over the first paint, and never at all on a screen wide
 * enough to have a browser install button of its own. Behind it the page
 * dims and blurs, so the card is the one thing in focus; a tap anywhere on
 * that scrim is "not now". The sheet: for iPhone,
 * where there is no install API, the two taps Safari needs, with the icons
 * they will be looking for.
 *
 * When it shows is the store's business (`cardDue`); the card itself only
 * adds the settling delay — and is mounted only while due, so the delay
 * starts over each time the store says yes again.
 */
export function InstallPrompt({ aboveNav = true }: { aboveNav?: boolean }) {
  const cardDue = useInstallStore((s) => s.cardDue);
  const method = useInstallStore((s) => s.method);

  return (
    <>
      {cardDue && method !== "none" && <InstallCard aboveNav={aboveNav} />}
      <IosInstallSheet />
    </>
  );
}

/** `aboveNav`: clear of the phone's bottom navigation bar; the visitor page
    has none, so there the card sits at the bottom edge itself. */
function InstallCard({ aboveNav }: { aboveNav: boolean }) {
  const { t } = useTranslation();
  const { method, install, dismissCard } = useInstallStore();
  const [settled, setSettled] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setSettled(true), SETTLE_MS);
    return () => window.clearTimeout(timer);
  }, []);

  if (!settled) return null;

  return (
    <div
      role="complementary"
      aria-label={t("install.title")}
      style={{ zIndex: "var(--z-toast)" }}
      className="fixed inset-0 md:hidden"
    >
      <button
        type="button"
        aria-label={t("install.notNow")}
        onClick={dismissCard}
        className="absolute inset-0 animate-fade-in bg-canvas/55 backdrop-blur-[3px]"
      />
      <div
        className={cn(
          "absolute inset-x-3 animate-slide-up rounded-xl border border-border bg-surface p-3 shadow-lg",
          aboveNav
            ? "bottom-[calc(4.25rem+env(safe-area-inset-bottom))]"
            : "bottom-[calc(0.75rem+env(safe-area-inset-bottom))]",
        )}
      >
        <div className="flex items-start gap-3">
          {/* The launcher icon itself, so what the card promises is what the
            home screen will show. */}
          <img
            src="/icon-192.png"
            alt=""
            width={44}
            height={44}
            className="size-11 shrink-0 rounded-[12px]"
          />
          <div className="min-w-0 flex-1">
            <p className="text-body-sm font-semibold text-ink">
              {t("install.title")}
            </p>
            <p className="mt-0.5 text-caption text-ink-muted">
              {t("install.body")}
            </p>
            <div className="mt-2.5 flex items-center gap-2">
              <Button size="sm" shape="pill" onClick={() => void install()}>
                {method === "ios" ? t("install.showHow") : t("install.cta")}
              </Button>
              <Button
                size="sm"
                shape="pill"
                variant="ghost"
                onClick={dismissCard}
              >
                {t("install.notNow")}
              </Button>
            </div>
          </div>
          <IconButton
            label={t("common.close")}
            className="-me-1 -mt-1 size-8"
            onClick={dismissCard}
          >
            <X size={16} aria-hidden="true" />
          </IconButton>
        </div>
      </div>
    </div>
  );
}

/** Safari's two taps, spelled out. Opened from the card or from the menu. */
function IosInstallSheet() {
  const { t } = useTranslation();
  const { iosSheetOpen, openIosSheet } = useInstallStore();

  return (
    <Modal
      open={iosSheetOpen}
      onOpenChange={openIosSheet}
      title={t("install.title")}
      description={t("install.iosIntro")}
    >
      <ol className="space-y-4">
        <li className="flex items-center gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-surface-subtle text-accent">
            <Share size={20} aria-hidden="true" />
          </span>
          <p className="text-body-sm text-ink">{t("install.iosStep1")}</p>
        </li>
        <li className="flex items-center gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-surface-subtle text-accent">
            <SquarePlus size={20} aria-hidden="true" />
          </span>
          <p className="text-body-sm text-ink">{t("install.iosStep2")}</p>
        </li>
      </ol>
      <p className="mt-5 text-caption text-ink-muted">{t("install.iosNote")}</p>
    </Modal>
  );
}
