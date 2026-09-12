import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

/** Every settings panel shares this frame: heading, hint, body, footer action. */
export function SettingsSection({
  title,
  hint,
  children,
  footer,
  tone = "default",
}: {
  title: string;
  hint?: string;
  children?: ReactNode;
  footer?: ReactNode;
  tone?: "default" | "danger";
}) {
  return (
    <section
      className={cn(
        "rounded-lg border bg-surface",
        tone === "danger" ? "border-danger/30" : "border-border"
      )}
    >
      <div className="border-b border-border px-5 py-4">
        <h2 className={cn("text-h3", tone === "danger" && "text-danger")}>{title}</h2>
        {hint && <p className="mt-1 text-body-sm text-ink-muted">{hint}</p>}
      </div>
      {children && <div className="px-5 py-5">{children}</div>}
      {footer && (
        <div className="flex justify-end gap-2 border-t border-border px-5 py-4">{footer}</div>
      )}
    </section>
  );
}
