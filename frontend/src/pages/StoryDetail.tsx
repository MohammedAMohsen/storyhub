import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import {
  Archive,
  ArrowLeft,
  Bookmark,
  Heart,
  MessageCircle,
  MoreVertical,
  Pencil,
  Trash2,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/cn";
import { excerpt, fullDate, readTimeMinutes } from "@/lib/format";
import { mediaUrl } from "@/lib/media";
import { useProfileLink } from "@/lib/profileLink";
import { useAuthStore } from "@/store/authStore";
import {
  Avatar,
  Button,
  EmptyState,
  IconButton,
  Menu,
  MenuContent,
  MenuItem,
  MenuSeparator,
  MenuTrigger,
  Modal,
  Skeleton,
  Spinner,
  ZoomableImage,
} from "@/components/ui";
import { PageContainer } from "@/components/PageContainer";
import { PageMeta } from "@/components/PageMeta";
import { FollowButton } from "@/components/profile/FollowButton";
import { ReadingProgress } from "@/components/story/ReadingProgress";
import { ShareButton } from "@/components/story/ShareButton";
import { StoryContent } from "@/components/story/StoryContent";
import { StoryGate } from "@/components/story/StoryGate";
import { readGate } from "@/lib/storyGate";
import { VisibilityMark } from "@/components/story/VisibilityMark";
import { CommentComposer, type CommentComposerHandle } from "@/components/story/CommentComposer";
import { CommentItem } from "@/components/story/CommentItem";
import { useStory } from "@/hooks/useStory";
import { useComments, useCreateComment } from "@/hooks/useComments";
import { useInfiniteScroll } from "@/hooks/useInfiniteScroll";
import {
  useArchiveStory,
  useBookmarkStory,
  useDeleteStory,
  useLikeStory,
} from "@/hooks/useStoryActions";

export function StoryDetail() {
  const { slug = "" } = useParams();
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const profileLink = useProfileLink();

  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const currentUsername = useAuthStore((s) => s.user?.username);

  const { data: story, isLoading, isError, error } = useStory(slug);
  const like = useLikeStory();
  const bookmark = useBookmarkStory();
  const archive = useArchiveStory();
  const remove = useDeleteStory();

  const comments = useComments(slug);
  const createComment = useCreateComment(slug);
  const commentItems = comments.data?.pages.flatMap((page) => page.results) ?? [];
  const totalComments = comments.data?.pages[0]?.count ?? 0;

  const [confirmDelete, setConfirmDelete] = useState(false);
  const composerRef = useRef<CommentComposerHandle>(null);
  const commentsRef = useRef<HTMLElement>(null);
  const sentinelRef = useInfiniteScroll({
    hasNextPage: comments.hasNextPage,
    isFetchingNextPage: comments.isFetchingNextPage,
    fetchNextPage: comments.fetchNextPage,
  });

  const openComment = searchParams.get("openComment");
  const openParent = searchParams.get("openParent");
  const loadedCount = commentItems.length;

  // Deep links from notifications land either on a specific comment or on the
  // comments section as a whole.
  useEffect(() => {
    if (openComment) {
      const target = document.getElementById(`comment-${openComment}`);
      if (target) {
        target.scrollIntoView({ behavior: "smooth", block: "center" });
        return;
      }
    }
    if (location.hash === "#comments" && loadedCount >= 0) {
      commentsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [openComment, location.hash, loadedCount]);

  function requireAuth(action: () => void) {
    if (!isAuthenticated) {
      navigate("/login");
      return;
    }
    action();
  }

  function focusComposer() {
    commentsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    if (isAuthenticated) window.setTimeout(() => composerRef.current?.focus(), 350);
  }

  if (isLoading) {
    return (
      <PageContainer width="prose">
        <div role="status" aria-busy="true" className="flex flex-col gap-5">
          <Skeleton className="h-4 w-24 rounded-full" />
          <Skeleton className="h-9 w-4/5 rounded-lg" />
          <Skeleton className="aspect-video w-full rounded-lg" />
          <Skeleton className="h-3 w-full rounded-full" />
          <Skeleton className="h-3 w-full rounded-full" />
          <Skeleton className="h-3 w-2/3 rounded-full" />
        </div>
      </PageContainer>
    );
  }

  const gate = readGate(error);
  if (gate) {
    return (
      <PageContainer width="prose">
        <PageMeta title={t("story.gate.title")} noIndex />
        <StoryGate author={gate.author} />
      </PageContainer>
    );
  }

  if (isError || !story) {
    return (
      <PageContainer width="prose">
        <PageMeta title={t("error.notFoundTitle")} noIndex />
        <EmptyState
          icon={MessageCircle}
          title={t("error.notFoundTitle")}
          body={t("error.notFoundBody")}
          action={
            <Button variant="secondary" shape="pill" onClick={() => navigate("/")}>
              {t("error.goHome")}
            </Button>
          }
        />
      </PageContainer>
    );
  }

  const isOwn = isAuthenticated && currentUsername === story.username;
  const cover = mediaUrl(story.cover);

  return (
    <PageContainer width="prose">
      <ReadingProgress />
      <PageMeta
        title={story.title || (story.full_name || story.username)}
        description={excerpt(story.content, 155)}
        image={cover}
        noIndex={story.status !== "Published"}
      />

      <Button
        variant="ghost"
        size="sm"
        className="-ms-3 mb-6"
        onClick={() => navigate(-1)}
      >
        <ArrowLeft size={16} aria-hidden="true" className="rtl:-scale-x-100" />
        {t("story.backToFeed")}
      </Button>

      <header className="mb-7 flex items-center gap-3">
        <Link to={profileLink(story.username)} className="flex min-w-0 items-center gap-3">
          <Avatar
              src={story.avatar}
              name={story.full_name}
              size="md"
              verified={story.is_verified}
              badgeRing="text-canvas"
            />
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 text-body-sm font-semibold text-ink">
              <bdi className="truncate">{story.full_name}</bdi>
              <VisibilityMark visibility={story.visibility} size={12} className="p-0.5" />
            </p>
            <p className="text-caption text-ink-muted">
              <time dateTime={story.created_at}>{fullDate(story.created_at)}</time>
              {" · "}
              {t("common.minRead", { count: readTimeMinutes(story.content) })}
            </p>
          </div>
        </Link>

        <div className="ms-auto flex shrink-0 items-center gap-2">
          {isOwn ? (
            <Menu>
              <MenuTrigger asChild>
                <IconButton label={t("story.moreActions")} size="sm">
                  <MoreVertical size={18} aria-hidden="true" />
                </IconButton>
              </MenuTrigger>
              <MenuContent>
                <MenuItem onSelect={() => navigate(`/write/${story.slug}`)}>
                  <Pencil size={15} aria-hidden="true" />
                  {t("common.edit")}
                </MenuItem>
                <MenuItem
                  disabled={story.status === "Archived" || archive.isPending}
                  onSelect={() => archive.mutate(story.slug, { onSuccess: () => navigate("/") })}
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
          ) : (
            <FollowButton username={story.username} isFollowing={story.is_following} />
          )}
        </div>
      </header>

      <article>
        {/* A phone is read at arm's length, not a desk: the title at the
            h2 size and the body at the interface size there, the full
            reading sizes from `sm` up. */}
        {story.title && (
          <h1 dir="auto" className="mb-6 text-h2 text-ink sm:text-h1">{story.title}</h1>
        )}

        {cover && (
          <ZoomableImage
            src={cover}
            alt=""
            width={680}
            height={383}
            className="mb-8 aspect-video w-full rounded-lg"
          />
        )}

        <StoryContent content={story.content} />
      </article>

      <div className="my-8 flex items-center gap-1 border-y border-border py-3">
        <Button
          variant="ghost"
          shape="pill"
          aria-pressed={story.is_liked}
          aria-label={story.is_liked ? t("story.unlike") : t("story.like")}
          onClick={() => requireAuth(() => like.mutate(story))}
          className={cn(story.is_liked && "text-danger hover:text-danger")}
        >
          <Heart size={18} aria-hidden="true" fill={story.is_liked ? "currentColor" : "none"} />
          <span className="tabular-nums">{story.likes_count}</span>
        </Button>

        <Button variant="ghost" shape="pill" onClick={focusComposer}>
          <MessageCircle size={18} aria-hidden="true" />
          <span className="tabular-nums">{story.comments_count}</span>
        </Button>

        <div className="ms-auto flex items-center gap-1">
          <ShareButton
            url={`${window.location.origin}/story/${story.slug}`}
            title={story.title || excerpt(story.content, 80)}
          />
          <IconButton
            label={story.is_saved ? t("story.unbookmark") : t("story.bookmark")}
            size="sm"
            aria-pressed={story.is_saved}
            onClick={() => requireAuth(() => bookmark.mutate(story))}
            className={cn(story.is_saved && "text-accent")}
          >
            <Bookmark size={17} aria-hidden="true" fill={story.is_saved ? "currentColor" : "none"} />
          </IconButton>
        </div>
      </div>

      <section id="comments" ref={commentsRef} className="scroll-mt-20 pb-10">
        <h2 className="mb-5 text-h3 text-ink">{t("story.responses", { count: totalComments })}</h2>

        {isAuthenticated ? (
          // Clearly more than the gap between two comments: this is the
          // break between what is being written and what has been said.
          <div className="mb-14">
            <CommentComposer
              ref={composerRef}
              variant="comment"
              isPending={createComment.isPending}
              onSubmit={(content) => createComment.mutate({ content })}
            />
          </div>
        ) : (
          <div className="mb-8 rounded-lg border border-border bg-surface-subtle p-4 text-center">
            <p className="text-body-sm text-ink-muted">
              <Link to="/login" className="font-semibold text-accent hover:underline">
                {t("nav.login")}
              </Link>{" "}
              {t("comments.loginToComment")}
            </p>
          </div>
        )}

        {comments.isLoading ? (
          <div className="flex flex-col gap-5" role="status" aria-busy="true">
            {[0, 1, 2].map((index) => (
              <div key={index} className="flex gap-3">
                <Skeleton className="size-10 shrink-0 rounded-full" />
                <Skeleton className="h-20 flex-1 rounded-lg" />
              </div>
            ))}
          </div>
        ) : commentItems.length ? (
          <div className="flex flex-col gap-7">
            {commentItems.map((comment) => (
              <CommentItem
                key={comment.id}
                comment={comment}
                storySlug={slug}
                forceOpenReplies={openParent === comment.id || openComment === comment.id}
              />
            ))}
          </div>
        ) : (
          <p className="text-body-sm text-ink-muted">{t("comments.empty")}</p>
        )}

        <div ref={sentinelRef} aria-hidden="true" className="h-1" />
        {comments.isFetchingNextPage && (
          <div className="flex justify-center py-4 text-ink-muted" role="status">
            <Spinner size={18} />
          </div>
        )}
      </section>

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
              onClick={() => remove.mutate(story.slug, { onSuccess: () => navigate("/") })}
            >
              {t("story.deleteConfirm")}
            </Button>
          </>
        }
      >
        <p className="text-body-sm text-ink-secondary">
          {t("story.deleteBody", { title: story.title })}
        </p>
      </Modal>
    </PageContainer>
  );
}
