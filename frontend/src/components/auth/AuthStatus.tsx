import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/cn";

/** The shared success/failure panel for activation, reset and email-change links. */
export function AuthStatus({
  icon: Icon,
  tone = "accent",
  title,
  body,
  action,
}: {
  icon: LucideIcon;
  tone?: "accent" | "danger";
  title: string;
  body?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center text-center">
      <span
        className={cn(
          "mb-5 flex size-14 items-center justify-center rounded-full",
          tone === "danger" ? "bg-danger-subtle text-danger" : "bg-accent-subtle text-accent-on-subtle"
        )}
      >
        <Icon size={24} aria-hidden="true" />
      </span>
      <h2 className="text-h3 text-ink">{title}</h2>
      {body && <p className="mt-2 text-body-sm text-ink-muted">{body}</p>}
      {action && <div className="mt-6 w-full">{action}</div>}
    </div>
  );
}
