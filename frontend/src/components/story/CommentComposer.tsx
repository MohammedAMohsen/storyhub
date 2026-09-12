import { forwardRef, useImperativeHandle, useRef, useState } from "react";
import { SendHorizontal } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Avatar, IconButton, Textarea } from "@/components/ui";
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

export const CommentComposer = forwardRef<CommentComposerHandle, CommentComposerProps>(
  function CommentComposer({ variant, onSubmit, isPending, autoFocus }, ref) {
    const { t } = useTranslation();
    const user = useAuthStore((s) => s.user);
    const [value, setValue] = useState("");
    const inputRef = useRef<HTMLTextAreaElement>(null);

    useImperativeHandle(ref, () => ({ focus: () => inputRef.current?.focus() }));

    const isReply = variant === "reply";

    function submit() {
      const trimmed = value.trim();
      if (!trimmed || isPending) return;
      onSubmit(trimmed);
      setValue("");
    }

    return (
      <div className={isReply ? "flex gap-2.5" : "flex gap-3"}>
        <Avatar src={user?.avatar} name={user?.full_name} size={isReply ? "sm" : "md"} />
        <div className="flex-1">
          <div className="relative">
            <Textarea
              ref={inputRef}
              autoFocus={autoFocus}
              value={value}
              onChange={(e) => setValue(e.target.value)}
              onKeyDown={(e) => {
                if ((e.metaKey || e.ctrlKey) && e.key === "Enter") submit();
              }}
              rows={isReply ? 2 : 3}
              aria-label={isReply ? t("comments.replyPlaceholder") : t("comments.placeholder")}
              placeholder={isReply ? t("comments.replyPlaceholder") : t("comments.placeholder")}
              className="pe-12"
            />
            <div className="absolute bottom-2 end-2">
              <IconButton
                label={isReply ? t("comments.reply") : t("story.comments")}
                variant="accent"
                size="sm"
                disabled={!value.trim() || isPending}
                onClick={submit}
              >
                <SendHorizontal size={16} aria-hidden="true" className="rtl:-scale-x-100" />
              </IconButton>
            </div>
          </div>
          {!isReply && (
            <p className="mt-1.5 text-end text-caption text-ink-muted">
              {t("comments.submitHint")}
            </p>
          )}
        </div>
      </div>
    );
  }
);
