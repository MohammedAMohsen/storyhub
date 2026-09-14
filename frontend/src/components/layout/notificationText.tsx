import type { ReactNode } from "react";
import type { TFunction } from "i18next";
import type { Notification } from "@/types";

const VERB_KEYS: Record<Notification["verb"], string> = {
  liked_story: "notifications.likedStory",
  liked_comment: "notifications.likedComment",
  commented: "notifications.commented",
  replied: "notifications.replied",
  new_follower: "notifications.newFollower",
  complete_profile: "notifications.completeProfile",
  story_published: "notifications.storyPublished",
};

/** One definition, used by both the header popover and the full panel. */
export function notificationText(n: Notification, t: TFunction): ReactNode {
  const target =
    n.target?.type === "story" && n.target.title
      ? n.target.title
      : n.target?.type === "comment" && n.target.content
        ? n.target.content
        : null;

  return (
    <>
      {t(VERB_KEYS[n.verb])}
      {target && <span className="text-accent"> “{target}”</span>}
    </>
  );
}
