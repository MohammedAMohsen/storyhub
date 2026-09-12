import { useTranslation } from "react-i18next";
import { cn } from "@/lib/cn";

/**
 * A twelve-point seal, not lucide's eight-lobe outline.
 *
 * Lobe count is the whole reason the old mark failed: eight wide lobes at 13px
 * put each lobe under a pixel and a half, so the silhouette dissolved into a
 * disc. Twelve short points survive the same size, because what carries a
 * shape when it is small is the outline and the contrast — never the detail.
 *
 * Geometry: alternating radii of 11.2 and 9.4 around (12,12) in a 24-unit box.
 */
const SEAL =
  "M12.00 0.80L14.43 2.92L17.60 2.30L18.65 5.35L21.70 6.40L21.08 9.57L23.20 12.00" +
  "L21.08 14.43L21.70 17.60L18.65 18.65L17.60 21.70L14.43 21.08L12.00 23.20" +
  "L9.57 21.08L6.40 21.70L5.35 18.65L2.30 17.60L2.92 14.43L0.80 12.00" +
  "L2.92 9.57L2.30 6.40L5.35 5.35L6.40 2.30L9.57 2.92Z";

const TICK = "M8.4 12.2l2.5 2.5 4.7-4.9";

/**
 * The verification mark — an enamel pin rather than a printed shape.
 *
 * Three layers, each doing one job:
 *
 *  1. **The halo** — a stroked copy of the seal underneath, in the colour of
 *     whatever is behind it. This cuts the badge out of the avatar instead of
 *     laying it on top, and it is what keeps the mark readable at 16px without
 *     making it bigger.
 *  2. **The rim** — the seal in a darkened accent. `color-mix` toward black
 *     rather than a second token, because accent and accent-hover swap which
 *     of them is darker between the light and dark themes; mixing always
 *     darkens, in both.
 *  3. **The face** — the same seal at 84%, in the accent. The step between rim
 *     and face is what makes it read as an object with an edge.
 */
export function VerifiedBadge({
  size = 19,
  surface = "text-surface",
  className,
}: {
  size?: number;
  /** Tailwind text colour naming the surface behind the badge. */
  surface?: string;
  className?: string;
}) {
  const { t } = useTranslation();

  return (
    <svg
      role="img"
      aria-label={t("profile.verified")}
      width={size}
      height={size}
      viewBox="-2 -2 28 28"
      className={cn("shrink-0", surface, className)}
    >
      <path d={SEAL} fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinejoin="round" />
      <path d={SEAL} fill="color-mix(in oklab, var(--c-accent) 68%, black)" />
      <path
        d={SEAL}
        fill="var(--c-accent)"
        transform="translate(12 12) scale(0.84) translate(-12 -12)"
      />
      <path
        d={TICK}
        fill="none"
        stroke="var(--c-accent-contrast)"
        strokeWidth="2.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
