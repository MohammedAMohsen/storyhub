import { Toaster as SonnerToaster } from "sonner";
import { useThemeStore } from "@/store/themeStore";

/**
 * Bottom-centre on purpose: it is the one position that needs no adjustment when the
 * document flips to RTL.
 */
export function Toaster() {
  const resolved = useThemeStore((s) => s.resolved);

  return (
    <SonnerToaster
      theme={resolved}
      position="bottom-center"
      offset={24}
      toastOptions={{
        style: { zIndex: "var(--z-toast)" },
        classNames: {
          toast:
            "!bg-surface !border !border-border !text-ink !rounded-lg !shadow-md !font-sans",
          description: "!text-ink-muted",
          actionButton: "!bg-accent-solid !text-on-accent-solid",
          cancelButton: "!bg-surface-subtle !text-ink-secondary",
          error: "!text-danger",
          success: "!text-success",
        },
      }}
    />
  );
}
