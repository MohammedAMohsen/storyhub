import { Lock, Users } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Modal, Skeleton } from "@/components/ui";
import { useFollowList } from "@/hooks/useProfile";
import { useInfiniteScroll } from "@/hooks/useInfiniteScroll";
import { useAuthStore } from "@/store/authStore";
import { UserCard } from "./UserCard";

interface FollowersModalProps {
  open: boolean;
  onClose: () => void;
  show: "followers" | "following";
  /** Omit to list the signed-in user's own connections. */
  author?: string;
}

export function FollowersModal({ open, onClose, show, author }: FollowersModalProps) {
  const { t } = useTranslation();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const query = useFollowList(show, author, open && isAuthenticated);
  const users = query.data?.pages.flatMap((page) => page.results ?? []) ?? [];

  const sentinelRef = useInfiniteScroll({
    hasNextPage: query.hasNextPage,
    isFetchingNextPage: query.isFetchingNextPage,
    fetchNextPage: query.fetchNextPage,
    rootMargin: "200px",
  });

  const title = show === "followers" ? t("profile.followers") : t("profile.followingCount");

  return (
    <Modal open={open} onOpenChange={(next) => !next && onClose()} title={title}>
      {!isAuthenticated ? (
        <Centered icon={<Lock size={24} aria-hidden="true" />} text={t("gate.body")} />
      ) : query.isLoading ? (
        <div className="flex flex-col gap-2" role="status" aria-busy="true">
          {[0, 1, 2, 3].map((index) => (
            <div key={index} className="flex items-center gap-3 p-2">
              <Skeleton className="size-10 shrink-0 rounded-full" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-3 w-32 rounded-full" />
                <Skeleton className="h-2.5 w-20 rounded-full" />
              </div>
            </div>
          ))}
        </div>
      ) : users.length ? (
        <div className="flex flex-col gap-0.5">
          {users.map((user) => (
            <UserCard key={user.username} user={user} compact />
          ))}
          <div ref={sentinelRef} aria-hidden="true" className="h-1" />
        </div>
      ) : (
        <Centered
          icon={<Users size={24} aria-hidden="true" />}
          text={show === "followers" ? t("empty.noFollowers") : t("empty.noFollowing")}
        />
      )}
    </Modal>
  );
}

function Centered({ icon, text }: { icon: React.ReactNode; text: string }) {
  return (
    <div className="flex flex-col items-center gap-3 py-10 text-center text-ink-muted">
      {icon}
      <p className="max-w-xs text-body-sm">{text}</p>
    </div>
  );
}
