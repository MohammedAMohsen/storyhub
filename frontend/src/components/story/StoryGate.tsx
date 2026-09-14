import { Link } from "react-router-dom";
import { Users } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Avatar, buttonVariants } from "@/components/ui";
import { FollowButton } from "@/components/profile/FollowButton";
import { useProfileLink } from "@/lib/profileLink";
import { useAuthStore } from "@/store/authStore";
import type { GateInfo } from "@/lib/storyGate";

/**
 * The page a reader meets instead of a story they cannot open yet.
 *
 * Not an error: the invitation is the point of a followers-only story. It
 * names the writer, shows their face, and puts the follow button right
 * there — following refreshes the story query, so the page opens in place
 * without a reload. A visitor is offered the two doors in.
 */
export function StoryGate({ author }: GateInfo) {
  const { t } = useTranslation();
  const profileLink = useProfileLink();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);

  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-5 rounded-lg border border-border bg-surface px-6 py-12 text-center">
      <span className="flex size-12 items-center justify-center rounded-full bg-accent-subtle text-accent-on-subtle">
        <Users size={22} aria-hidden="true" />
      </span>

      <div>
        <h1 className="text-h3 text-ink">{t("story.gate.title")}</h1>
        <p className="mt-2 text-body-sm text-ink-muted">
          {t(isAuthenticated ? "story.gate.body" : "story.gate.bodyVisitor", {
            name: author.full_name,
          })}
        </p>
      </div>

      <Link
        to={profileLink(author.username)}
        className="flex items-center gap-3 rounded-full py-1 pe-4 ps-1 transition-colors duration-150 hover:bg-surface-subtle"
      >
        <Avatar src={author.avatar} name={author.full_name} size="md" verified={author.is_verified} />
        <span className="text-start">
          <span className="block text-body-sm font-semibold text-ink">
            <bdi>{author.full_name}</bdi>
          </span>
          <span className="block text-caption text-ink-muted">
            <bdi>@{author.username}</bdi>
          </span>
        </span>
      </Link>

      {isAuthenticated ? (
        <FollowButton username={author.username} isFollowing={false} />
      ) : (
        <div className="flex flex-wrap justify-center gap-2">
          <Link to="/login" className={buttonVariants({ shape: "pill" })}>
            {t("nav.login")}
          </Link>
          <Link to="/signup" className={buttonVariants({ shape: "pill", variant: "secondary" })}>
            {t("nav.signup")}
          </Link>
        </div>
      )}
    </div>
  );
}
