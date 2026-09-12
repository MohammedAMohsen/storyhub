/**
 * Whether the visitor has asked for less movement.
 *
 * base.css already collapses every CSS animation and transition for these
 * users, globally. What it cannot reach is motion driven from JavaScript — a
 * `setTimeout` chain typing a sentence, or a staggered sequence of arrivals —
 * so anything of that kind has to ask here and offer the finished state
 * instead.
 */
export function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}
