import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Archive,
  Bookmark,
  ChevronRight,
  Heart,
  MessageCircle,
  MoreVertical,
  Pencil,
  Trash2,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/cn";
import { excerpt, fullDate, hasMoreThanExcerpt, readTimeMinutes, relativeTimeCompact } from "@/lib/format";
import { mediaUrl } from "@/lib/media";
import { useProfileLink } from "@/lib/profileLink";
import { useCategoryLabel } from "@/lib/categoryLabel";
import { FollowButton } from "@/components/profile/FollowButton";
import { VisibilityMark } from "./VisibilityMark";
import { useAuthStore } from "@/store/authStore";
import {
  Avatar,
  Button,
  Chip,
  IconButton,
  Menu,
  MenuContent,
  MenuItem,
  MenuSeparator,
  MenuTrigger,
  Modal,
} from "@/components/ui";
import {
  useArchiveStory,
  useBookmarkStory,
  useDeleteStory,
  useLikeStory,
} from "@/hooks/useStoryActions";
import type { Story } from "@/types";

interface StoryCardProps {
  story: Story;
  /** Shows a draft/archived badge — only meaningful on the author's own lists. */
  showStatus?: boolean;
}

/** An untitled card shows more of the text, since nothing else names it. */
const UNTITLED_EXCERPT_CHARS = 220;

export function StoryCard({ story, showStatus }: StoryCardProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const profileLink = useProfileLink();
  const categoryLabel = useCategoryLabel();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const currentUsername = useAuthStore((s) => s.user?.username);

  const like = useLikeStory();
  const bookmark = useBookmarkStory();
  const archive = useArchiveStory();
  const remove = useDeleteStory();

  const [confirmDelete, setConfirmDelete] = useState(false);

  const isOwn = isAuthenticated && currentUsername === story.username;
  const cover = mediaUrl(story.cover);
  const storyHref = `/story/${story.slug}`;
  const tags = story.tags.slice(0, 3);

  function requireAuth(action: () => void) {
    if (!isAuthenticated) {
      navigate("/login");
      return;
    }
    action();
  }

  return (
    <article className="rounded-lg border border-border bg-surface p-4 transition-colors duration-150 hover:border-border-strong">
      {/* No stretched overlay link. One covering the whole card is what made the
          author link open the story and swallowed the actions menu entirely. */}
      {/* The byline is two lines beside the picture — who, then when and for
          whom — like every feed people already read. The age sits here with
          the audience mark, not in the footer: "20h" is a fact about the
          writer's act of publishing, and moving it up leaves the footer one
          short label and the actions, with room for both on a phone. */}
      <header className="mb-3 flex items-center gap-2.5">
        <Link to={profileLink(story.username)} tabIndex={-1} className="shrink-0">
          <Avatar
            src={story.avatar}
            name={story.full_name}
            size="sm"
            verified={story.is_verified}
          />
        </Link>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <Link
              to={profileLink(story.username)}
              className="min-w-0 truncate text-body-sm font-semibold text-ink transition-colors duration-150 hover:text-accent"
            >
              <bdi>{story.full_name}</bdi>
            </Link>
            {!isOwn && (
              <>
                <span aria-hidden="true" className="text-ink-muted">
                  ·
                </span>
                <FollowButton
                  username={story.username}
                  isFollowing={story.is_following}
                  appearance="inline"
                />
              </>
            )}
            {showStatus && story.status !== "Published" && (
              <Chip variant="outline" className="shrink-0">
                {t(`story.status.${story.status.toLowerCase()}`)}
              </Chip>
            )}
          </div>

          <div className="mt-0.5 flex items-center gap-1.5 text-caption text-ink-muted">
            <time dateTime={story.created_at} title={fullDate(story.created_at)}>
              {relativeTimeCompact(story.created_at)}
            </time>
            <span aria-hidden="true">·</span>
            <VisibilityMark visibility={story.visibility} size={13} className="bg-transparent p-0" />
          </div>
        </div>

        {isOwn && (
          <div className="-me-1.5 shrink-0">
            <Menu>
              <MenuTrigger asChild>
                <IconButton label={t("story.moreActions")} size="sm">
                  <MoreVertical size={17} aria-hidden="true" />
                </IconButton>
              </MenuTrigger>
              <MenuContent>
                <MenuItem onSelect={() => navigate(`/write/${story.slug}`)}>
                  <Pencil size={15} aria-hidden="true" />
                  {t("common.edit")}
                </MenuItem>
                <MenuItem
                  disabled={story.status === "Archived" || archive.isPending}
                  onSelect={() => archive.mutate(story.slug)}
                >
                  <Archive size={15} aria-hidden="true" />
                  {story.status === "Archived" ? t("common.archived") : t("common.archive")}
                </MenuItem>
                <MenuSeparator />
                <MenuItem danger onSelect={() => setConfirmDelete(true)}>
                  <Trash2 size={15} aria-hidden="true" />
                  {t("common.delete")}
                </MenuItem>
              </MenuContent>
            </Menu>
          </div>
        )}
      </header>

      <div className="flex gap-4">
        <div className="flex min-w-0 flex-1 flex-col">
          {(story.category || tags.length > 0) && (
            <div className="mb-2 flex flex-wrap items-center gap-1.5">
              {story.category && (
                <Chip to={`/?category=${encodeURIComponent(story.category_slug ?? "")}`}>
                  {categoryLabel(story.category)}
                </Chip>
              )}
              {tags.map((tag) => (
                <Chip key={tag} variant="outline" to={`/?tag=${encodeURIComponent(tag)}`}>
                  <bdi>#{tag}</bdi>
                </Chip>
              ))}
            </div>
          )}

          {story.title ? (
            <>
              <h3 dir="auto" className="text-body font-semibold leading-snug text-ink">
                <Link to={storyHref} className="transition-colors duration-150 hover:text-accent">
                  {story.title}
                </Link>
              </h3>

              <p dir="auto" className="mt-1.5 line-clamp-2 text-body-sm text-ink-muted">
                {excerpt(story.content)}
              </p>
            </>
          ) : (
            /* Untitled: the text is the face of the card. Full ink at the
               body size, three lines rather than two, and the link on the
               text itself — a note, not a headline with nothing under it. */
            <p dir="auto" className="line-clamp-3 text-body leading-relaxed text-ink">
              <Link to={storyHref} className="transition-colors duration-150 hover:text-accent">
                {excerpt(story.content, UNTITLED_EXCERPT_CHARS)}
              </Link>
            </p>
          )}

          {/* Shown only when the card is actually holding something back, so a
              story short enough to fit gets no button at all. Kept to caption
              size and a single accent word: the card's job is to invite, and a
              loud button would compete with the title for that job. */}
          {hasMoreThanExcerpt(story.content, story.title ? undefined : UNTITLED_EXCERPT_CHARS) && (
            <Link
              to={storyHref}
              aria-label={story.title ? `${t("common.readMore")}: ${story.title}` : t("common.readMore")}
              className="group/more mt-1.5 inline-flex w-fit items-center gap-0.5 text-caption font-semibold text-accent transition-colors duration-150 hover:text-accent-hover"
            >
              {t("common.readMore")}
              <ChevronRight
                size={13}
                aria-hidden="true"
                className="transition-transform duration-150 group-hover/more:translate-x-0.5 rtl:-scale-x-100 rtl:group-hover/more:-translate-x-0.5"
              />
            </Link>
          )}
        </div>

        {cover && (
          <Link to={storyHref} tabIndex={-1} aria-hidden="true" className="shrink-0">
            <img
              src={cover}
              alt=""
              loading="lazy"
              decoding="async"
              width={104}
              height={80}
              className="h-20 w-26 rounded-md object-cover"
            />
          </Link>
        )}
      </div>

      {/* Full card width, so the action row lands in the same place whether or
          not the story has a cover. One label at the start, the actions at the
          end: nothing here can wrap. */}
      <footer className="mt-3 flex items-center gap-2">
        <span className="shrink-0 text-caption text-ink-muted">
          {t("common.minRead", { count: readTimeMinutes(story.content) })}
        </span>

        <div className="ms-auto flex items-center gap-1">
          <Button
            variant="ghost"
            size="sm"
            shape="pill"
            aria-pressed={story.is_liked}
            aria-label={story.is_liked ? t("story.unlike") : t("story.like")}
            onClick={() => requireAuth(() => like.mutate(story))}
            className={cn("px-2", story.is_liked && "text-danger hover:text-danger")}
          >
            <Heart size={16} aria-hidden="true" fill={story.is_liked ? "currentColor" : "none"} />
            <span className="text-caption tabular-nums">{story.likes_count}</span>
          </Button>

          <Link
            to={`${storyHref}#comments`}
            aria-label={t("story.comments")}
            className="inline-flex h-8 items-center gap-2 rounded-full px-2 text-ink-muted transition-colors duration-150 hover:bg-surface-subtle hover:text-ink"
          >
            <MessageCircle size={16} aria-hidden="true" />
            <span className="text-caption tabular-nums">{story.comments_count}</span>
          </Link>

          <IconButton
            label={story.is_saved ? t("story.unbookmark") : t("story.bookmark")}
            size="sm"
            aria-pressed={story.is_saved}
            onClick={() => requireAuth(() => bookmark.mutate(story))}
            className={cn(story.is_saved && "text-accent")}
          >
            <Bookmark size={16} aria-hidden="true" fill={story.is_saved ? "currentColor" : "none"} />
          </IconButton>
        </div>
      </footer>

      <Modal
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title={t("story.deleteTitle")}
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirmDelete(false)}>
              {t("common.cancel")}
            </Button>
            <Button
              variant="danger"
              loading={remove.isPending}
              onClick={() => remove.mutate(story.slug, { onSuccess: () => setConfirmDelete(false) })}
            >
              {t("story.deleteConfirm")}
            </Button>
          </>
        }
      >
        <p className="text-body-sm text-ink-secondary">
          {t("story.deleteBody", { title: story.title || excerpt(story.content, 60) })}
        </p>
      </Modal>
    </article>
  );
}
