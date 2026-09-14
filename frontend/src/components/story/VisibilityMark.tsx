import { Globe, Users } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/cn";
import { Tooltip } from "@/components/ui";
import type { StoryVisibility } from "@/types";

/**
 * The small sign of who a story is for: a globe for everyone, people for
 * the author's followers.
 *
 * Both audiences are marked, in the same style, so the sign reads as one
 * vocabulary rather than an alarm that appears on some cards. It sits
 * beside the author's name — the audience is a fact about who the story is
 * *from* and *for*, not about its subject — as an icon with the words on
 * hover and for screen readers.
 */
export function VisibilityMark({
  visibility,
  size = 14,
  className,
}: {
  visibility: StoryVisibility;
  size?: number;
  className?: string;
}) {
  const { t } = useTranslation();
  const followers = visibility === "Followers";
  const Icon = followers ? Users : Globe;
  const label = t(followers ? "story.visibility.followers" : "story.visibility.public");
  return (
    <Tooltip content={label}>
      <span
        role="img"
        aria-label={label}
        className={cn(
          "inline-flex shrink-0 items-center justify-center rounded-full p-1",
          followers
            ? "bg-accent-subtle text-accent-on-subtle"
            : "bg-surface-subtle text-ink-muted",
          className
        )}
      >
        <Icon size={size} aria-hidden="true" />
      </span>
    </Tooltip>
  );
}
