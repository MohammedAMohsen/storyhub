import { useEffect, useRef, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { prefersReducedMotion } from "@/lib/motion";
import { DotField } from "@/components/ui/DotField";

/**
 * The deep plane the page opens and closes on.
 *
 * The hero is pinned at the top of the page and the closing at the bottom,
 * with the sheet of sections sliding between them, so the two planes read as
 * one surface — and carry the same marks in the same corners to say so.
 *
 * The marks drift a few pixels against the pointer, in the same way the
 * sign-in panel's do: the position is written straight to CSS variables on
 * the section, no React state, so pointer movement never triggers a render.
 * The orbit moves against the hand and the survey mark with it, at different
 * amounts, which is what gives the plane depth rather than a wobble.
 *
 * `DotField` is the site's own magnetic dot grid, lifted straight off the
 * sign-in panel. Reusing it is the point — the visitor meets the same surface
 * here that they will meet when they create an account.
 */
export function LandingPlane({
  children,
  marks = true,
  className,
}: {
  children: ReactNode;
  /** The drifting geometry in the corners. */
  marks?: boolean;
  className?: string;
}) {
  const planeRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const plane = planeRef.current;
    if (!plane || !marks || prefersReducedMotion()) return;

    let frame = 0;
    let nextX = 0;
    let nextY = 0;

    const apply = () => {
      frame = 0;
      plane.style.setProperty("--drift-x", nextX.toFixed(3));
      plane.style.setProperty("--drift-y", nextY.toFixed(3));
    };
    const onMove = (event: PointerEvent) => {
      const rect = plane.getBoundingClientRect();
      nextX = (event.clientX - rect.left) / rect.width - 0.5;
      nextY = (event.clientY - rect.top) / rect.height - 0.5;
      if (!frame) frame = requestAnimationFrame(apply);
    };
    const onLeave = () => {
      nextX = 0;
      nextY = 0;
      if (!frame) frame = requestAnimationFrame(apply);
    };

    plane.addEventListener("pointermove", onMove);
    plane.addEventListener("pointerleave", onLeave);
    return () => {
      if (frame) cancelAnimationFrame(frame);
      plane.removeEventListener("pointermove", onMove);
      plane.removeEventListener("pointerleave", onLeave);
    };
  }, [marks]);

  return (
    <section
      ref={planeRef}
      className={cn("landing-grain relative overflow-hidden bg-panel", className)}
    >
      <DotField className="pointer-events-none absolute inset-0" />

      {marks && (
        <>
          {/* The orbit, running off the top-inline-end corner, with a point
              riding it. Ninety seconds a turn. In the panel accent, and at
              forty-five percent: at a quarter of the theme accent these were
              invisible in light mode, which defeats their one job of keeping
              a full-screen plane from reading as empty. */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -end-40 -top-52 hidden transition-transform duration-700 ease-out md:block"
            style={{
              transform:
                "translate3d(calc(var(--drift-x, 0) * -22px), calc(var(--drift-y, 0) * -22px), 0)",
            }}
          >
            <div className="mark-drift">
              <div className="size-[34rem] animate-[spin_90s_linear_infinite] rounded-full border border-panel-accent/45">
                <span className="absolute start-1/2 top-0 size-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-panel-accent" />
              </div>
            </div>
          </div>

          {/* The survey mark, off the bottom-inline-start corner. */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-24 -start-24 hidden size-80 transition-transform duration-700 ease-out md:block"
            style={{
              transform:
                "translate3d(calc(var(--drift-x, 0) * 14px), calc(var(--drift-y, 0) * 14px), 0)",
            }}
          >
            <svg
              viewBox="0 0 400 400"
              fill="none"
              stroke="currentColor"
              className="text-panel-accent/45"
            >
              <circle cx="200" cy="200" r="160" />
              <circle cx="200" cy="200" r="78" />
              <line x1="200" y1="0" x2="200" y2="400" />
              <line x1="0" y1="200" x2="400" y2="200" />
            </svg>
          </div>
        </>
      )}

      <div className="relative">{children}</div>
    </section>
  );
}
