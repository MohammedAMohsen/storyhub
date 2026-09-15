import {
  forwardRef,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import { SendHorizontal } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Avatar } from "@/components/ui";
import { cn } from "@/lib/cn";
import { useAuthStore } from "@/store/authStore";

export interface CommentComposerHandle {
  focus: () => void;
}

interface CommentComposerProps {
  variant: "comment" | "reply";
  onSubmit: (content: string) => void;
  isPending?: boolean;
  autoFocus?: boolean;
}

/** The API refuses anything longer; the count only shows near the edge. */
const MAX_LENGTH = 2000;
const COUNTER_FROM = MAX_LENGTH - 200;

/** Lines the field grows to before it starts scrolling. */
const MAX_HEIGHT = { comment: 220, reply: 180 };

/** A phone keyboard's Enter is for new lines; the button sends. */
function coarsePointer(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches;
}

/**
 * Where a comment is written.
 *
 * At rest it is one line — a pill with a placeholder and a quiet send mark —
 * because most comments are one line, and a three-row box asks for an essay.
 * It grows with what is typed, a line at a time, up to a few lines, and
 * only then scrolls. The send button lives inside the field at its end and
 * comes alive (filled, in the accent) the moment there is something to send.
 *
 * Enter sends and Shift+Enter breaks the line, the way every messaging app
 * has taught people; Ctrl/Cmd+Enter still works for those who expect it. On
 * a touch device Enter breaks the line instead — the keyboard's Enter is not
 * a send key there — and the button does the sending.
 */
export const CommentComposer = forwardRef<CommentComposerHandle, CommentComposerProps>(
  function CommentComposer({ variant, onSubmit, isPending, autoFocus }, ref) {
    const { t } = useTranslation();
    const user = useAuthStore((s) => s.user);
    const [value, setValue] = useState("");
    const [focused, setFocused] = useState(false);
    const inputRef = useRef<HTMLTextAreaElement>(null);

    useImperativeHandle(ref, () => ({ focus: () => inputRef.current?.focus() }));

    const isReply = variant === "reply";
    const trimmed = value.trim();
    const canSend = trimmed.length > 0 && trimmed.length <= MAX_LENGTH && !isPending;

    // Fit the field to its text: collapse, then take the scroll height.
    useLayoutEffect(() => {
      const el = inputRef.current;
      if (!el) return;
      el.style.height = "0px";
      const max = MAX_HEIGHT[variant];
      el.style.height = `${Math.min(el.scrollHeight, max)}px`;
      el.style.overflowY = el.scrollHeight > max ? "auto" : "hidden";
    }, [value, variant]);

    function submit() {
      if (!canSend) return;
      onSubmit(trimmed);
      setValue("");
    }

    function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
      if (event.key !== "Enter") return;
      if (event.metaKey || event.ctrlKey) {
        event.preventDefault();
        submit();
        return;
      }
      if (event.shiftKey || coarsePointer()) return;
      event.preventDefault();
      submit();
    }

    // The picture sits at the top, level with the first line, and stays there
    // as the field grows — a comment is read from its first line.
    return (
      <div className={cn("flex items-start", isReply ? "gap-2.5" : "gap-3")}>
        <Avatar
          src={user?.avatar}
          name={user?.full_name}
          size={isReply ? "sm" : "md"}
          className="mt-1"
        />

        <div className="min-w-0 flex-1">
          <div
            className={cn(
              "flex items-end border bg-surface-subtle transition-colors duration-150",
              isReply ? "rounded-[20px] ps-3.5 pe-1 py-1" : "rounded-[22px] ps-4 pe-1.5 py-1.5",
              focused ? "border-accent bg-surface" : "border-border hover:border-border-strong"
            )}
          >
            <textarea
              ref={inputRef}
              autoFocus={autoFocus}
              value={value}
              rows={1}
              maxLength={MAX_LENGTH + 100}
              onChange={(event) => setValue(event.target.value)}
              onKeyDown={onKeyDown}
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
              aria-label={isReply ? t("comments.replyPlaceholder") : t("comments.placeholder")}
              placeholder={isReply ? t("comments.replyPlaceholder") : t("comments.placeholder")}
              className={cn(
                "min-w-0 flex-1 resize-none bg-transparent leading-[1.45] text-ink outline-none placeholder:text-ink-muted",
                isReply ? "py-1 text-body-sm" : "py-1.5 text-body"
              )}
            />
            <button
              type="button"
              onClick={submit}
              disabled={!canSend}
              aria-label={isReply ? t("comments.reply") : t("story.comments")}
              className={cn(
                "mb-0.5 flex shrink-0 items-center justify-center rounded-full transition-[background-color,color,transform] duration-150",
                isReply ? "size-7" : "size-8",
                canSend
                  ? "bg-accent-solid text-on-accent-solid hover:brightness-110 active:scale-95"
                  : "text-ink-muted/60"
              )}
            >
              <SendHorizontal size={isReply ? 14 : 16} aria-hidden="true" className="rtl:-scale-x-100" />
            </button>
          </div>

          {/* Only while writing, and only what is useful right then: the key
              hint where a keyboard has an Enter worth explaining, the count
              only near the limit. */}
          {focused && (!coarsePointer() || trimmed.length >= COUNTER_FROM) && (
            <div className="mt-1.5 flex justify-between gap-3 px-1 text-caption text-ink-muted">
              <span>{coarsePointer() ? "" : t("comments.submitHint")}</span>
              {trimmed.length >= COUNTER_FROM && (
                <span className={cn("tabular-nums", trimmed.length > MAX_LENGTH && "text-danger")}>
                  {trimmed.length} / {MAX_LENGTH}
                </span>
              )}
            </div>
          )}
        </div>
      </div>
    );
  }
);
