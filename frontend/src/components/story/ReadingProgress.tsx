import { useEffect, useState } from "react";

/**
 * The 2px progress line the design brief specified but v1 never built.
 * Driven by scroll position with rAF throttling so it costs nothing measurable.
 */
export function ReadingProgress() {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    let frame = 0;

    const update = () => {
      frame = 0;
      const scrollable = document.documentElement.scrollHeight - window.innerHeight;
      setProgress(scrollable > 0 ? Math.min(1, window.scrollY / scrollable) : 0);
    };

    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };

    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      if (frame) cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      style={{ zIndex: "var(--z-sticky)" }}
      className="pointer-events-none fixed inset-x-0 top-0 h-0.5"
    >
      <div
        className="h-full origin-[left_center] bg-accent transition-transform duration-75 rtl:origin-[right_center]"
        style={{ transform: `scaleX(${progress})` }}
      />
    </div>
  );
}
