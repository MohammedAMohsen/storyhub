import { useEffect } from "react";
import { Toaster as SonnerToaster } from "sonner";
import { useThemeStore } from "@/store/themeStore";

/**
 * Bottom-centre on purpose: it is the one position that needs no adjustment when the
 * document flips to RTL.
 *
 * Two things sonner does not do on its own, both learnt from phones:
 *
 * - A toast goes away when it is tapped. Sonner dismisses on swipe and on
 *   its close button; the whole toast is a more honest target on a phone.
 *   Tapping a *collapsed stack* still spreads it out (sonner's own move —
 *   the stack is not expanded yet at that moment, so we stand aside); a
 *   tap on a spread-out toast, or on a lone one, dismisses it.
 * - A touch expands the stack — the tap fires a synthetic mouseenter — and
 *   nothing ever fires the mouseleave that would collapse it, so its timers
 *   stayed paused and every later toast stayed on screen. A touch anywhere
 *   outside the toasts now sends that mouseleave.
 */
export function Toaster() {
  const resolved = useThemeStore((s) => s.resolved);

  useEffect(() => {
    const toaster = () => document.querySelector<HTMLElement>("[data-sonner-toaster]");
    const collapse = () =>
      toaster()?.dispatchEvent(
        new MouseEvent("mouseout", { bubbles: true, relatedTarget: document.body })
      );

    // Whether the stack was already spread out when the press began. A
    // mouse hovers first, so it is; a finger's tap fires the synthetic
    // mouseenter *between* press and click, so by click time the stack
    // reads as expanded although the reader has not seen it yet — judged
    // at click, that first tap dismissed instead of spreading.
    let expandedAtPress = false;
    const onPress = (event: PointerEvent) => {
      const item = (event.target as HTMLElement | null)?.closest<HTMLElement>("[data-sonner-toast]");
      if (item) expandedAtPress = item.dataset.expanded === "true";
    };
    const onClick = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      const item = target?.closest<HTMLElement>("[data-sonner-toast]");
      if (!item || target?.closest("button, a")) return;
      const stacked = (toaster()?.querySelectorAll("[data-sonner-toast]").length ?? 0) > 1;
      if (stacked && !expandedAtPress) return;
      item.querySelector<HTMLButtonElement>("[data-close-button]")?.click();
    };
    const onTouch = (event: PointerEvent) => {
      if (event.pointerType !== "touch") return;
      if ((event.target as HTMLElement | null)?.closest("[data-sonner-toast]")) return;
      collapse();
    };
    document.addEventListener("pointerdown", onPress);
    document.addEventListener("click", onClick);
    document.addEventListener("pointerup", onTouch);
    return () => {
      document.removeEventListener("pointerdown", onPress);
      document.removeEventListener("click", onClick);
      document.removeEventListener("pointerup", onTouch);
    };
  }, []);

  return (
    <SonnerToaster
      theme={resolved}
      position="bottom-center"
      offset={24}
      closeButton
      toastOptions={{
        style: { zIndex: "var(--z-toast)" },
        classNames: {
          toast:
            "!bg-surface !border !border-border !text-ink !rounded-lg !shadow-md !font-sans cursor-pointer",
          description: "!text-ink-muted",
          actionButton: "!bg-accent-solid !text-on-accent-solid",
          cancelButton: "!bg-surface-subtle !text-ink-secondary",
          closeButton: "!bg-surface !border-border !text-ink-muted",
          error: "!text-danger",
          success: "!text-success",
        },
      }}
    />
  );
}
