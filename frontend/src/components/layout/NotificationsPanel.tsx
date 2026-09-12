import { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { BellOff } from "lucide-react";
import { useTranslation } from "react-i18next";
import { relativeTime } from "@/lib/format";
import { Avatar, Modal, Skeleton } from "@/components/ui";
import { useUIStore } from "@/store/uiStore";
import { useNotificationsInfinite } from "@/hooks/useNotifications";
import { resolveNotificationHref } from "@/lib/notificationLink";
import { notificationText } from "./notificationText";
import { cn } from "@/lib/cn";
import type { Notification } from "@/types";

export function NotificationsPanel() {
  const { t } = useTranslation();
  const open = useUIStore((s) => s.notificationsOpen);
  const setOpen = useUIStore((s) => s.setNotifications);
  const { data, fetchNextPage, hasNextPage, isFetchingNextPage, isLoading } =
    useNotificationsInfinite(open);

  const sentinel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = sentinel.current;
    if (!el || !open) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting && hasNextPage && !isFetchingNextPage) void fetchNextPage();
      },
      { rootMargin: "200px" }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [open, hasNextPage, isFetchingNextPage, fetchNextPage]);

  const notifications = data?.pages.flatMap((p) => p.results) ?? [];

  return (
    <Modal open={open} onOpenChange={setOpen} title={t("notifications.title")}>
      {isLoading ? (
        <div className="flex flex-col gap-3" role="status" aria-busy="true">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="flex gap-3 p-2">
              <Skeleton className="size-10 shrink-0 rounded-full" />
              <div className="flex-1 space-y-2 py-1">
                <Skeleton className="h-3 w-3/4" />
                <Skeleton className="h-2.5 w-20" />
              </div>
            </div>
          ))}
        </div>
      ) : notifications.length ? (
        <div className="flex flex-col gap-0.5">
          {notifications.map((n, i) => (
            <Row key={i} notification={n} onNavigate={() => setOpen(false)} />
          ))}
          <div ref={sentinel} className="h-2" />
        </div>
      ) : (
        <div className="flex flex-col items-center gap-3 py-10 text-center">
          <BellOff size={26} className="text-ink-muted" aria-hidden="true" />
          <p className="text-body-sm text-ink-muted">{t("notifications.empty")}</p>
        </div>
      )}
    </Modal>
  );
}

function Row({
  notification: n,
  onNavigate,
}: {
  notification: Notification;
  onNavigate: () => void;
}) {
  const { t } = useTranslation();
  const href = resolveNotificationHref(n);

  const body = (
    <div
      className={cn(
        "flex items-start gap-3 rounded-md p-2.5 transition-colors duration-150",
        n.is_read ? "hover:bg-surface-subtle" : "bg-accent-subtle/50 hover:bg-accent-subtle"
      )}
    >
      <Avatar src={n.actor.avatar} name={n.actor.full_name} size="md" />
      <div className="min-w-0 flex-1">
        <p className="text-body-sm text-ink-secondary">
          <span className="font-semibold text-ink">
            <bdi>{n.actor.full_name ?? n.actor.username}</bdi>
          </span>{" "}
          {notificationText(n, t)}
        </p>
        <span className="text-caption text-ink-muted">
          {relativeTime(n.created_at)}
        </span>
      </div>
      {!n.is_read && <span className="mt-2 size-2 shrink-0 rounded-full bg-accent" />}
    </div>
  );

  return href ? (
    <Link to={href} onClick={onNavigate}>
      {body}
    </Link>
  ) : (
    body
  );
}
