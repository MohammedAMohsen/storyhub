import type { ReactNode } from "react";
import { Globe } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Avatar, ClampedText, VerifiedBadge, ZoomableImage } from "@/components/ui";
import { mediaUrl } from "@/lib/media";
import { GitHubIcon, LinkedInIcon } from "./BrandIcons";

interface ProfileHeaderProps {
  name: string;
  username?: string;
  avatar?: string | null;
  cover?: string | null;
  bio?: string | null;
  verified?: boolean;
  storyCount: number;
  followerCount: number;
  followingCount: number;
  links?: { website?: string; github?: string; linkedin?: string };
  /** Private-only details such as location and birthday. */
  privateMeta?: ReactNode;
  actions?: ReactNode;
  onShowFollowers: () => void;
  onShowFollowing: () => void;
}

/** Shared by the private and public profiles, which were near-duplicates in v1. */
export function ProfileHeader({
  name,
  username,
  avatar,
  cover,
  bio,
  verified,
  storyCount,
  followerCount,
  followingCount,
  links,
  privateMeta,
  actions,
  onShowFollowers,
  onShowFollowing,
}: ProfileHeaderProps) {
  const { t } = useTranslation();
  const coverUrl = mediaUrl(cover);
  const avatarUrl = mediaUrl(avatar);

  return (
    <header className="mb-8 overflow-hidden rounded-lg border border-border bg-surface">
      {/* 128/160px put the cover at roughly 5:1 — a stripe, and the 96px
          avatar overlapping it ate a quarter of what was left. 160/208 brings
          it to ~3.9:1, close to what other profiles use, and costs the
          information block below nothing: the two are separate rows. */}
      <div className="h-40 bg-surface-muted md:h-52">
        {coverUrl && <ZoomableImage src={coverUrl} alt={name} className="size-full" />}
      </div>

      <div className="px-5 pb-5">
        <div className="-mt-10 flex items-end justify-between gap-4">
          <div className="relative">
            <span className="block rounded-full ring-4 ring-surface">
              {avatarUrl ? (
                <ZoomableImage
                  src={avatarUrl}
                  alt={name}
                  rounded="full"
                  className="size-24 rounded-full"
                />
              ) : (
                <Avatar src={avatar} name={name} size="xl" />
              )}
            </span>

            {/* Placed here rather than passed to Avatar: this header shows the
                picture through ZoomableImage when there is one, so a badge
                living inside Avatar appeared only for the account that had no
                avatar at all — which, given the default image, is nobody. */}
            {verified && (
              <VerifiedBadge size={30} className="absolute -bottom-0.5 -end-0.5" />
            )}
          </div>
          {actions && <div className="flex items-center gap-2 pb-1">{actions}</div>}
        </div>

        {/* `<bdi>`, not `dir="auto"` on the heading. Auto-direction on the
            block itself made an Arabic name sit flush right on an English page
            while the @handle under it stayed left — two lines of the same
            identity pulling opposite ways. Isolating the *text* lets the line
            follow the page and the letters follow the language. The handle is
            isolated too, so the @ stays in front of the name in either
            direction. */}
        <div className="mt-3">
          <h1 className="text-h3 text-ink">
            <bdi>{name}</bdi>
          </h1>
          {username && (
            <p className="text-body-sm text-ink-muted">
              <bdi>@{username}</bdi>
            </p>
          )}
        </div>

        {bio && (
          <div className="mt-3 max-w-prose">
            <ClampedText className="text-body-sm text-ink-secondary">{bio}</ClampedText>
          </div>
        )}

        {(privateMeta || links) && (
          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 text-caption text-ink-muted">
            {privateMeta}
            {links?.website && (
              <ProfileLink href={links.website} label={t("profile.website")}>
                <Globe size={18} aria-hidden="true" />
              </ProfileLink>
            )}
            {links?.github && (
              <ProfileLink href={links.github} label="GitHub">
                <GitHubIcon size={18} />
              </ProfileLink>
            )}
            {links?.linkedin && (
              <ProfileLink href={links.linkedin} label="LinkedIn">
                <LinkedInIcon size={18} />
              </ProfileLink>
            )}
          </div>
        )}

        <div className="mt-4 flex items-center gap-5 border-t border-border pt-4 text-body-sm">
          <span>
            <span className="font-semibold text-ink">{storyCount}</span>{" "}
            <span className="text-ink-muted">{t("profile.stories")}</span>
          </span>
          <CountButton count={followerCount} label={t("profile.followers")} onClick={onShowFollowers} />
          <CountButton
            count={followingCount}
            label={t("profile.followingCount")}
            onClick={onShowFollowing}
          />
        </div>
      </div>
    </header>
  );
}

function CountButton({
  count,
  label,
  onClick,
}: {
  count: number;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="text-body-sm transition-colors duration-150 hover:text-accent"
    >
      <span className="font-semibold text-ink">{count}</span>{" "}
      <span className="text-ink-muted">{label}</span>
    </button>
  );
}

function ProfileLink({
  href,
  label,
  children,
}: {
  href: string;
  label: string;
  children: ReactNode;
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer noopener"
      aria-label={label}
      className="inline-flex size-8 items-center justify-center rounded-md text-ink-secondary transition-colors duration-150 hover:bg-surface-subtle hover:text-accent"
    >
      {children}
    </a>
  );
}
