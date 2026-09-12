import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/cn";
import { useProfileLink } from "@/lib/profileLink";
import { useAuthStore } from "@/store/authStore";
import { Avatar, cardClass } from "@/components/ui";
import { FollowButton } from "./FollowButton";
import type { FollowUser } from "@/types";

function compactCount(value: number) {
  return value >= 1000 ? `${(value / 1000).toFixed(1).replace(/\.0$/, "")}k` : String(value);
}

/** Used by both the Following page (as a card) and the follow lists (compact). */
export function UserCard({ user, compact }: { user: FollowUser; compact?: boolean }) {
  const { t } = useTranslation();
  const profileLink = useProfileLink();
  const currentUsername = useAuthStore((s) => s.user?.username);
  const isSelf = currentUsername === user.username;

  return (
    <div
      className={cn(
        "flex items-start gap-3",
        compact
          ? "rounded-md p-2 transition-colors duration-150 hover:bg-surface-subtle"
          : cardClass() + " p-4"
      )}
    >
      <Link to={profileLink(user.username)} className="flex min-w-0 flex-1 items-start gap-3">
        <Avatar
            src={user.avatar}
            name={user.full_name}
            size={compact ? "md" : "lg"}
            verified={user.is_verified}
          />
        <div className="min-w-0 flex-1">
          <p className="truncate text-body-sm font-semibold text-ink">
            <bdi>{user.full_name}</bdi>
          </p>
          <p className="truncate text-caption text-ink-muted">
            <bdi>@{user.username}</bdi>
          </p>

          {!compact && (
            <>
              {(user.story_count !== undefined || user.followers_count !== undefined) && (
                <p className="mt-1 text-caption text-ink-muted">
                  {user.story_count ?? 0} {t("profile.stories")} · {compactCount(user.followers_count ?? 0)}{" "}
                  {t("profile.followers")}
                </p>
              )}
              {user.bio && (
                <p dir="auto" className="mt-2 line-clamp-2 text-body-sm text-ink-muted">
                  {user.bio}
                </p>
              )}
            </>
          )}
        </div>
      </Link>

      {!isSelf && (
        <FollowButton
          username={user.username}
          isFollowing={user.is_following}
          className="shrink-0"
        />
      )}
    </div>
  );
}
