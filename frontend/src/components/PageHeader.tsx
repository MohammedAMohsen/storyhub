import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

/** The heading block every list page repeated with slightly different spacing. */
export function PageHeader({
  icon: Icon,
  title,
  action,
}: {
  icon?: LucideIcon;
  title: string;
  action?: ReactNode;
}) {
  return (
    <div className="mb-6 flex items-center gap-3">
      {Icon && (
        <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-accent-subtle text-accent-on-subtle">
          <Icon size={18} aria-hidden="true" />
        </span>
      )}
      <h1 className="text-h2">{title}</h1>
      {action && <div className="ms-auto">{action}</div>}
    </div>
  );
}
