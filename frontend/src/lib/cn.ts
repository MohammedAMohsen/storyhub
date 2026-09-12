import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

/**
 * tailwind-merge only knows Tailwind's stock scales. Our theme renames both
 * font sizes and colours, so `text-label` (a size) and `text-ink-inverse` (a
 * colour) both looked like unknown `text-*` utilities — the same conflict group
 * — and the later one silently deleted the earlier. That is how primary buttons
 * ended up with their label the same colour as their background.
 *
 * Listing the scales explicitly puts each utility in the right group again.
 */
const FONT_SIZES = [
  "display",
  "h1",
  "h2",
  "h3",
  "prose",
  "body",
  "body-sm",
  "label",
  "caption",
];

const COLORS = [
  "canvas",
  "surface",
  "surface-subtle",
  "surface-muted",
  "border",
  "border-strong",
  "ink",
  "ink-secondary",
  "ink-muted",
  "ink-inverse",
  "accent",
  "accent-hover",
  "accent-subtle",
  "accent-on-subtle",
  "accent-contrast",
  "accent-solid",
  "on-accent-solid",
  "panel",
  "on-panel",
  "scrim",
  "scrim-strong",
  "danger",
  "danger-subtle",
  "danger-contrast",
  "success",
  "success-subtle",
  "warning",
  "warning-subtle",
];

const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      "font-size": [{ text: FONT_SIZES }],
      "text-color": [{ text: COLORS }],
      "bg-color": [{ bg: COLORS }],
      "border-color": [{ border: COLORS }],
      "border-color-s": [{ "border-s": COLORS }],
      "border-color-e": [{ "border-e": COLORS }],
      "ring-color": [{ ring: COLORS }],
      "outline-color": [{ outline: COLORS }],
      "divide-color": [{ divide: COLORS }],
      fill: [{ fill: COLORS }],
      stroke: [{ stroke: COLORS }],
      "placeholder-color": [{ placeholder: COLORS }],
      "caret-color": [{ caret: COLORS }],
    },
  },
});

/** Merge conditional class names, letting later Tailwind utilities win. */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
