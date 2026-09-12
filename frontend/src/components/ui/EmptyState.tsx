import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  body?: string;
  action?: ReactNode;
  className?: string;
}

export function EmptyState({ icon: Icon, title, body, action, className }: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-lg border border-border bg-surface px-6 py-16 text-center",
        className
      )}
    >
      <span className="mb-5 flex size-14 items-center justify-center rounded-full bg-surface-subtle text-ink-muted">
        <Icon size={24} aria-hidden="true" />
      </span>
      <h3 className="text-h3 text-ink">{title}</h3>
      {body && <p className="mt-2 max-w-sm text-body-sm text-ink-muted">{body}</p>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}
