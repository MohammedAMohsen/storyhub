import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { useInView } from "./useInView";

/** How far it travels, in pixels. Small on purpose. */
const DISTANCE = 18;

/**
 * Content that rises gently into place the first time it is scrolled to.
 *
 * An `IntersectionObserver` rather than CSS `animation-timeline: view()`, for
 * one reason that matters here: a view timeline ties the animation's *progress*
 * to scroll position, so the element half-appears while you are still
 * scrolling and reverses when you scroll back. That is exactly the sharp,
 * pinned feeling to avoid. An observer fires once and hands the motion to a
 * normal transition, which runs at its own pace and then stays put.
 */
export function Reveal({
  children,
  delay = 0,
  className,
}: {
  children: ReactNode;
  /** Milliseconds. Stagger siblings 70–140ms apart; more reads as a queue. */
  delay?: number;
  className?: string;
}) {
  const { ref, inView } = useInView<HTMLDivElement>();

  return (
    <div
      ref={ref}
      style={{
        transitionDelay: inView ? `${delay}ms` : "0ms",
        transform: inView ? undefined : `translateY(${DISTANCE}px)`,
      }}
      className={cn(
        "transition-[opacity,transform] duration-700 ease-out will-change-transform",
        inView ? "opacity-100" : "opacity-0",
        className
      )}
    >
      {children}
    </div>
  );
}
