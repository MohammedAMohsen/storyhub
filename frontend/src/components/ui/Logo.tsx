import { cn } from "@/lib/cn";

/**
 * Three tapering lines: the shape reads as "text" instantly and survives 20px,
 * which the collapsed rail requires. Drawn as SVG with token fills, so it costs
 * ~1 KB and follows the theme without a second asset.
 *
 * The lines are ragged on one edge and flush on the other — that is what makes
 * them read as text rather than as a menu icon. Which edge is flush therefore
 * has to follow the reading direction, so the mark mirrors in Arabic. The
 * wordmark beside it does not: "StoryHub" is a name, not a direction.
 */
export function LogoMark({
  size = 24,
  tone = "ink",
  className,
}: {
  size?: number;
  /** `on-panel` for the deep plane, where ink is invisible and the ordinary
      accent is too dark in light mode. */
  tone?: "ink" | "on-panel";
  className?: string;
}) {
  const onPanel = tone === "on-panel";
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      className={cn("shrink-0 rtl:-scale-x-100", className)}
      role="img"
      aria-label="StoryHub"
    >
      <rect
        x="4"
        y="7"
        width="24"
        height="4.5"
        rx="2.25"
        className={onPanel ? "fill-panel-accent" : "fill-accent"}
      />
      <rect
        x="4"
        y="14"
        width="18"
        height="4.5"
        rx="2.25"
        className={onPanel ? "fill-on-panel" : "fill-ink"}
      />
      <rect
        x="4"
        y="21"
        width="11"
        height="4.5"
        rx="2.25"
        className={cn("opacity-35", onPanel ? "fill-on-panel" : "fill-ink")}
      />
    </svg>
  );
}

export function Logo({ className, markSize = 24 }: { className?: string; markSize?: number }) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <LogoMark size={markSize} />
      <span className="font-display text-[19px] font-semibold -tracking-[0.02em] text-ink">
        StoryHub
      </span>
    </span>
  );
}
