import { useEffect, useRef, useState } from "react";
import { prefersReducedMotion } from "@/lib/motion";

/**
 * Nothing to observe: the element is treated as already seen, so anything that
 * depends on this is visible from the first paint rather than waiting for a
 * callback that will never come.
 */
function alreadyShown(): boolean {
  return typeof IntersectionObserver === "undefined" || prefersReducedMotion();
}

/**
 * True once the element has been scrolled to, and true for good after that.
 *
 * One-shot on purpose: content that re-animates every time it crosses the
 * viewport turns a page into a slideshow, and a reader scrolling back to
 * re-read something should find it where they left it.
 */
export function useInView<T extends HTMLElement>(options?: {
  threshold?: number;
  rootMargin?: string;
}) {
  const ref = useRef<T>(null);
  const [inView, setInView] = useState(alreadyShown);
  const threshold = options?.threshold ?? 0.15;
  // Fires a little before the top edge arrives, so the motion is finishing as
  // the element reaches comfortable reading height rather than starting there.
  const rootMargin = options?.rootMargin ?? "0px 0px -8% 0px";

  useEffect(() => {
    if (inView) return;
    const node = ref.current;
    if (!node) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        setInView(true);
        observer.disconnect();
      },
      { threshold, rootMargin }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [inView, threshold, rootMargin]);

  return { ref, inView };
}
