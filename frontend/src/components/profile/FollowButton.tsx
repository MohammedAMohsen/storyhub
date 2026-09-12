import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/cn";
import { Button, type ButtonProps } from "@/components/ui";
import { useAuthStore } from "@/store/authStore";
import { useFollowUser } from "@/hooks/useStoryActions";

interface FollowButtonProps {
  username: string;
  isFollowing: boolean;
  size?: ButtonProps["size"];
  className?: string;
  /** "inline" reads as part of a sentence beside the author's name. */
  appearance?: "button" | "inline";
}

/** One follow control, used by the profile header, the follow lists and the story page. */
export function FollowButton({
  username,
  isFollowing,
  size = "sm",
  className,
  appearance = "button",
}: FollowButtonProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const follow = useFollowUser();

  function act() {
    if (!isAuthenticated) {
      navigate("/follow-required");
      return;
    }
    follow.mutate({ username, isFollowing });
  }

  if (appearance === "inline") {
    return (
      <button
        type="button"
        onClick={act}
        aria-pressed={isFollowing}
        className={cn(
          "shrink-0 text-caption font-semibold transition-colors duration-150",
          isFollowing ? "text-ink-muted hover:text-ink" : "text-accent hover:text-accent-hover",
          className
        )}
      >
        {isFollowing ? t("story.following") : t("story.follow")}
      </button>
    );
  }

  return (
    <Button
      size={size}
      shape="pill"
      variant={isFollowing ? "secondary" : "primary"}
      className={cn("min-w-24", className)}
      aria-pressed={isFollowing}
      // A fixed floor keeps the control from resizing between the two labels.
      onClick={act}
    >
      {isFollowing ? t("story.following") : t("story.follow")}
    </Button>
  );
}
