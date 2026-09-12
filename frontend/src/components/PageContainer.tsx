import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

/**
 * One place decides how wide each kind of page is. v1 let every page invent its
 * own max-width, which is how the layout drifted wide and uneven.
 */
const WIDTHS = {
  /** Story feeds and lists — grows on large displays so the page is not
   *  mostly margin. */
  feed: "max-w-[680px] xl:max-w-[740px] 2xl:max-w-[820px]",
  /** Long-form reading: the measure that keeps line length comfortable. */
  prose: "max-w-[680px]",
  /** Grid-shaped pages — profiles, settings, explore. */
  wide: "max-w-[880px] 2xl:max-w-[1000px]",
} as const;

export function PageContainer({
  width = "feed",
  className,
  children,
}: {
  width?: keyof typeof WIDTHS;
  className?: string;
  children: ReactNode;
}) {
  return <div className={cn("mx-auto w-full", WIDTHS[width], className)}>{children}</div>;
}
