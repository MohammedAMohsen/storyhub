import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { CornerDownRight, Heart, MoreVertical, Pencil, Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/cn";
import { relativeTime } from "@/lib/format";
import { useProfileLink } from "@/lib/profileLink";
import { useAuthStore } from "@/store/authStore";
import {
  Avatar,
  Button,
  IconButton,
  Menu,
  MenuContent,
  MenuItem,
  MenuTrigger,
  Modal,
  Spinner,
  Textarea,
} from "@/components/ui";
import {
  useCreateComment,
  useDeleteComment,
  useLikeComment,
  useReplies,
  useUpdateComment,
} from "@/hooks/useComments";
import { CommentComposer } from "./CommentComposer";
import type { Comment } from "@/types";

interface CommentItemProps {
  comment: Comment;
  storySlug: string;
  isReply?: boolean;
  /** Opens the thread when a notification deep-links into it. */
  forceOpenReplies?: boolean;
}

export function CommentItem({
  comment,
  storySlug,
  isReply = false,
  forceOpenReplies = false,
}: CommentItemProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const profileLink = useProfileLink();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const currentUsername = useAuthStore((s) => s.user?.username);
  const isOwner = isAuthenticated && currentUsername === comment.username;

  // null means "follow the prop"; once the reader toggles, their choice wins.
  const [manualOpen, setManualOpen] = useState<boolean | null>(null);
  const repliesOpen = manualOpen ?? forceOpenReplies;
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(comment.content);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const replies = useReplies(comment.id, repliesOpen && !isReply);
  const replyItems = replies.data?.pages.flatMap((page) => page.results) ?? [];

  const createReply = useCreateComment(storySlug);
  const updateComment = useUpdateComment(storySlug);
  const deleteComment = useDeleteComment(storySlug);
  const likeComment = useLikeComment(storySlug);

  function requireAuth(action: () => void) {
    if (!isAuthenticated) {
      navigate("/login");
      return;
    }
    action();
  }

  function saveEdit() {
    const content = draft.trim();
    if (!content || content === comment.content) {
      setEditing(false);
      return;
    }
    updateComment.mutate({ comment, content }, { onSuccess: () => setEditing(false) });
  }

  return (
    <article id={`comment-${comment.id}`} className="scroll-mt-20">
      <div className="flex gap-3">
        <Link to={profileLink(comment.username)} className="shrink-0">
          <Avatar
            src={comment.avatar}
            name={comment.full_name}
            size={isReply ? "sm" : "md"}
            verified={comment.is_verified}
            // The comment list sits on the page itself, not on a card.
            badgeRing="text-canvas"
          />
        </Link>

        <div className="min-w-0 flex-1">
          <div className="rounded-lg bg-surface-subtle px-3.5 py-3">
            <div className="flex items-start gap-2">
              <div className="min-w-0 flex-1">
                <Link
                  to={profileLink(comment.username)}
                  className="text-body-sm font-semibold text-ink transition-colors duration-150 hover:text-accent"
                >
                  <bdi>{comment.full_name}</bdi>
                </Link>
                <time dateTime={comment.created_at} className="ms-2 text-caption text-ink-muted">
                  {relativeTime(comment.created_at)}
                </time>
              </div>

              {isOwner && !editing && (
                <Menu>
                  <MenuTrigger asChild>
                    <IconButton label={t("story.moreActions")} size="sm" className="-me-1.5 -mt-1">
                      <MoreVertical size={16} aria-hidden="true" />
                    </IconButton>
                  </MenuTrigger>
                  <MenuContent>
                    <MenuItem
                      onSelect={() => {
                        setDraft(comment.content);
                        setEditing(true);
                      }}
                    >
                      <Pencil size={15} aria-hidden="true" />
                      {t("common.edit")}
                    </MenuItem>
                    <MenuItem danger onSelect={() => setConfirmDelete(true)}>
                      <Trash2 size={15} aria-hidden="true" />
                      {t("common.delete")}
                    </MenuItem>
                  </MenuContent>
                </Menu>
              )}
            </div>

            {editing ? (
              <div className="mt-2 flex flex-col gap-2">
                <Textarea
                  autoFocus
                  rows={3}
                  value={draft}
                  aria-label={t("common.edit")}
                  onChange={(e) => setDraft(e.target.value)}
                />
                <div className="flex justify-end gap-2">
                  <Button size="sm" variant="ghost" onClick={() => setEditing(false)}>
                    {t("common.cancel")}
                  </Button>
                  <Button size="sm" loading={updateComment.isPending} onClick={saveEdit}>
                    {t("common.save")}
                  </Button>
                </div>
              </div>
            ) : (
              <p dir="auto" className="mt-1.5 whitespace-pre-line text-body-sm text-ink-secondary">
                {comment.content}
              </p>
            )}
          </div>

          <div className="mt-1.5 flex items-center gap-1">
            <Button
              size="sm"
              variant="ghost"
              shape="pill"
              aria-pressed={comment.is_liked}
              aria-label={comment.is_liked ? t("story.unlike") : t("story.like")}
              onClick={() => requireAuth(() => likeComment.mutate(comment))}
              className={cn("px-2", comment.is_liked && "text-danger hover:text-danger")}
            >
              <Heart size={14} aria-hidden="true" fill={comment.is_liked ? "currentColor" : "none"} />
              <span className="text-caption tabular-nums">{comment.likes_count}</span>
            </Button>

            {!isReply && (
              <Button
                size="sm"
                variant="ghost"
                shape="pill"
                aria-expanded={repliesOpen}
                onClick={() => setManualOpen(!repliesOpen)}
                className="px-2"
              >
                <CornerDownRight size={14} aria-hidden="true" className="rtl:-scale-x-100" />
                <span className="text-caption">
                  {comment.replies_count > 0
                    ? t("comments.replies", { count: comment.replies_count })
                    : t("comments.reply")}
                </span>
              </Button>
            )}
          </div>

          {/* A single inline-start border replaces v1's connector, which measured
              element positions in a layout effect and re-ran on every change. */}
          {!isReply && repliesOpen && (
            <div className="mt-4 flex flex-col gap-5 border-s border-border ps-4">
              {isAuthenticated && (
                <div className="pb-3">
                  <CommentComposer
                    variant="reply"
                    autoFocus
                    isPending={createReply.isPending}
                    onSubmit={(content) => createReply.mutate({ content, parent: comment.id })}
                  />
                </div>
              )}

              {replies.isLoading ? (
                <div className="flex justify-center py-2 text-ink-muted" role="status">
                  <Spinner size={16} />
                </div>
              ) : (
                replyItems.map((reply) => (
                  <CommentItem key={reply.id} comment={reply} storySlug={storySlug} isReply />
                ))
              )}

              {replies.hasNextPage && (
                <Button
                  size="sm"
                  variant="link"
                  className="self-start"
                  loading={replies.isFetchingNextPage}
                  onClick={() => void replies.fetchNextPage()}
                >
                  {t("common.loadMore")}
                </Button>
              )}
            </div>
          )}
        </div>
      </div>

      <Modal
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title={isReply ? t("comments.deleteReplyTitle") : t("comments.deleteTitle")}
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirmDelete(false)}>
              {t("common.cancel")}
            </Button>
            <Button
              variant="danger"
              loading={deleteComment.isPending}
              onClick={() =>
                deleteComment.mutate(comment, { onSuccess: () => setConfirmDelete(false) })
              }
            >
              {t("common.delete")}
            </Button>
          </>
        }
      >
        <p className="text-body-sm text-ink-secondary">{t("comments.deleteBody")}</p>
      </Modal>
    </article>
  );
}
