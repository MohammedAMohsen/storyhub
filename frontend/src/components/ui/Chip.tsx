import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/cn";

const chipVariants = cva(
  "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-caption transition-colors duration-150",
  {
    variants: {
      variant: {
        neutral: "bg-surface-subtle text-ink-secondary",
        accent: "bg-accent-subtle text-accent-on-subtle",
        outline: "border border-border text-ink-muted",
      },
      clickable: { true: "hover:bg-accent-subtle hover:text-accent-on-subtle" },
    },
    defaultVariants: { variant: "neutral" },
  }
);

interface ChipProps extends VariantProps<typeof chipVariants> {
  children: ReactNode;
  to?: string;
  className?: string;
}

export function Chip({ children, to, variant, className }: ChipProps) {
  const classes = cn(chipVariants({ variant, clickable: to ? true : undefined }), className);
  return to ? (
    <Link to={to} className={classes}>
      {children}
    </Link>
  ) : (
    <span className={classes}>{children}</span>
  );
}
