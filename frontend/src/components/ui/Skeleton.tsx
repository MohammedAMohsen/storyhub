import { cn } from "@/lib/cn";

/** A loading placeholder shaped like the content it stands in for. */
export function Skeleton({ className }: { className?: string }) {
  return <span aria-hidden="true" className={cn("skeleton block", className)} />;
}

/** Wraps a skeleton tree so assistive tech announces the wait once, not per box. */
export function SkeletonGroup({
  children,
  label,
  className,
}: {
  children: React.ReactNode;
  label: string;
  className?: string;
}) {
  return (
    <div role="status" aria-busy="true" aria-label={label} className={className}>
      {children}
    </div>
  );
}
