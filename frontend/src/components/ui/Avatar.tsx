import { User } from "lucide-react";
import { VerifiedBadge } from "./VerifiedBadge";
import { cn } from "@/lib/cn";
import { mediaUrl } from "@/lib/media";

// The badge is half the avatar, near enough — the ratio the large platforms
// use. At the old 13-on-32 (40%) it was legible in isolation and invisible in
// a feed, which is the only place it has to work.
const SIZES = {
  xs: { box: "size-6", icon: 12, badge: 12 },
  sm: { box: "size-8", icon: 14, badge: 16 },
  md: { box: "size-10", icon: 18, badge: 19 },
  lg: { box: "size-14", icon: 24, badge: 24 },
  xl: { box: "size-24", icon: 40, badge: 30 },
} as const;

interface AvatarProps {
  src?: string | null;
  name?: string | null;
  size?: keyof typeof SIZES;
  className?: string;
  /** Draws the verification mark on the picture, sized to it. */
  verified?: boolean;
  /** Tailwind text colour naming the surface behind the badge. */
  badgeRing?: string;
}

/**
 * One rule: a profile has a picture. The API guarantees it — the model carries
 * a default image and removing an upload restores that default — so this
 * component only ever renders that picture.
 *
 * It used to draw the initials of a name instead when no URL arrived, which
 * meant the same person could appear two different ways on two screens
 * depending on which request had populated the avatar. The neutral icon below
 * is not a second identity: it is what a missing URL looks like, and with the
 * API's guarantee it should never be seen.
 */
export function Avatar({
  src,
  name,
  size = "md",
  className,
  verified,
  badgeRing,
}: AvatarProps) {
  const preset = SIZES[size];
  const url = mediaUrl(src);

  const picture = (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-surface-muted align-middle text-ink-muted",
        preset.box,
        className
      )}
    >
      {url ? (
        <img
          src={url}
          alt={name ?? ""}
          loading="lazy"
          decoding="async"
          className="size-full object-cover"
        />
      ) : (
        <User size={preset.icon} aria-hidden="true" />
      )}
    </span>
  );

  // The mark belongs on the picture, not beside the name: it identifies the
  // person, and the picture is what the eye reads as the person.
  if (!verified) return picture;

  return (
    <span className="relative inline-flex shrink-0 align-middle">
      {picture}
      <VerifiedBadge
        size={preset.badge}
        surface={badgeRing}
        className="absolute -bottom-0.5 -end-0.5"
      />
    </span>
  );
}
