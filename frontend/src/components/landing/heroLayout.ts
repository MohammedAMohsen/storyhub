/**
 * The hero's skeleton, shared with the loading fallback.
 *
 * The fallback is meant to be the hero's first frame: a caret on the plane,
 * which the hero then takes over without anything moving. That only holds if
 * the caret is measured by exactly the same boxes — the same stack padding,
 * the same wordmark line above it, the same headline measure — so those
 * classes live here, in one place, and neither side can drift from the other.
 */

/** The full-height column the wordmark, headline and buttons are centred in. */
export const HERO_STACK =
  "mx-auto flex min-h-[100svh] w-full max-w-[1200px] flex-col items-center justify-center px-5 pb-32 pt-28 text-center md:px-8";

/** The mark and the name, above the headline. */
export const HERO_WORDMARK =
  "wordmark mb-14 inline-flex items-center gap-3 font-display text-[14px] font-semibold text-on-panel sm:mb-16 sm:text-[16px]";

/**
 * The headline's measure and reserved height. `ch` resolves against the
 * element's own font size, so it has to sit on the element that carries the
 * display size: 20ch on a 16px wrapper is 258px, which once broke this line
 * over four. The reserved height is what stops the buttons below from
 * jumping every time the sentence gains or loses a line mid-performance.
 */
export const HERO_HEADLINE =
  "mx-auto min-h-[3.55em] max-w-[20ch] font-display text-[clamp(1.75rem,6vw,3.5rem)] font-semibold leading-[1.18] -tracking-[0.02em] text-on-panel sm:min-h-[2.36em]";

/** The caret at the end of the headline, sized by the headline's own em. */
export const HERO_CARET =
  "animate-caret ms-1 inline-block h-[0.92em] w-[3px] rounded-full bg-panel-accent align-[-0.12em]";
