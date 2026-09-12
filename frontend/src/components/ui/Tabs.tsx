import * as RadixTabs from "@radix-ui/react-tabs";
import { cn } from "@/lib/cn";

/**
 * The active state is pure CSS on data-state, replacing v1's hand-measured
 * indicator: nothing to measure, nothing to re-measure on resize.
 */
export function Tabs(props: React.ComponentProps<typeof RadixTabs.Root>) {
  return <RadixTabs.Root {...props} />;
}

export function TabPanel(props: React.ComponentProps<typeof RadixTabs.Content>) {
  return <RadixTabs.Content {...props} />;
}

type TabVariant = "underline" | "pill";

export function TabList({
  children,
  className,
  label,
  variant = "underline",
}: {
  children: React.ReactNode;
  className?: string;
  label: string;
  variant?: TabVariant;
}) {
  return (
    <RadixTabs.List
      aria-label={label}
      className={cn(
        variant === "underline"
          ? "flex items-center gap-6 border-b border-border"
          : "inline-flex items-center gap-1 rounded-full border border-border bg-surface p-1",
        className
      )}
    >
      {children}
    </RadixTabs.List>
  );
}

export function Tab({
  value,
  children,
  className,
  variant = "underline",
}: {
  value: string;
  children: React.ReactNode;
  className?: string;
  variant?: TabVariant;
}) {
  return (
    <RadixTabs.Trigger
      value={value}
      className={cn(
        "group relative inline-flex items-center gap-2 text-body-sm transition-colors duration-150",
        variant === "underline"
          ? "px-1 pb-3 text-ink-muted hover:text-ink data-[state=active]:font-semibold data-[state=active]:text-ink"
          : "rounded-full px-4 py-1.5 text-ink-muted hover:text-ink data-[state=active]:bg-accent-solid data-[state=active]:text-on-accent-solid",
        className
      )}
    >
      {children}
      {variant === "underline" && (
        // Grows from the centre on activation — motion without measuring
        // anything, which is what the hand-rolled indicator needed a layout
        // effect and a ResizeObserver to achieve.
        <span
          aria-hidden="true"
          className="absolute inset-x-0 -bottom-px h-0.5 origin-center scale-x-0 rounded-full bg-accent transition-transform duration-200 ease-out group-data-[state=active]:scale-x-100"
        />
      )}
    </RadixTabs.Trigger>
  );
}
