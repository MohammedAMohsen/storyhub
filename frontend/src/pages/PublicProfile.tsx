import { useState } from "react";
import { Navigate, useNavigate, useParams } from "react-router-dom";
import { BookOpen, Mail } from "lucide-react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Button, EmptyState, Skeleton } from "@/components/ui";
import { PageContainer } from "@/components/PageContainer";
import { PageMeta } from "@/components/PageMeta";
import { ProfileHeader } from "@/components/profile/ProfileHeader";
import { FollowersModal } from "@/components/profile/FollowersModal";
import { FollowButton } from "@/components/profile/FollowButton";
import { StoryList } from "@/components/story/StoryList";
import { useAuthorStories } from "@/hooks/useAuthorStories";
import { usePublicProfile } from "@/hooks/useProfile";
import { useAuthStore } from "@/store/authStore";
import { mediaUrl } from "@/lib/media";

export function PublicProfile() {
  const { username = "" } = useParams();
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { isAuthenticated, user } = useAuthStore();
  const [followList, setFollowList] = useState<"followers" | "following" | null>(null);

  const { data: profile, isLoading, isError } = usePublicProfile(username);
  const stories = useAuthorStories(username, Boolean(profile));
  const items = stories.data?.pages.flatMap((page) => page.results ?? []) ?? [];

  if (isAuthenticated && user?.username === username) {
    return <Navigate to="/profile" replace />;
  }

  if (isLoading) {
    return (
      <PageContainer>
        <div role="status" aria-busy="true" className="flex flex-col gap-4">
          <Skeleton className="h-56 rounded-lg" />
          <Skeleton className="h-32 rounded-lg" />
        </div>
      </PageContainer>
    );
  }

  if (isError || !profile) {
    return (
      <PageContainer>
        <PageMeta title={t("error.notFoundTitle")} noIndex />
        <EmptyState
          icon={BookOpen}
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

  return (
    <PageContainer>
      <PageMeta
        title={profile.full_name}
        description={profile.bio ?? undefined}
        image={mediaUrl(profile.avatar)}
      />

      <ProfileHeader
        name={profile.full_name}
        username={profile.username}
        avatar={profile.avatar}
        cover={profile.cover}
        bio={profile.bio}
        verified={profile.is_identity_verified}
        storyCount={profile.story_count}
        followerCount={profile.followers_count}
        followingCount={profile.following_count}
        links={{
          website: profile.website,
          github: profile.github,
          linkedin: profile.linkedin,
        }}
        onShowFollowers={() => setFollowList("followers")}
        onShowFollowing={() => setFollowList("following")}
        actions={
          <>
            <FollowButton username={profile.username} isFollowing={profile.is_following} />
            <Button
              variant="secondary"
              size="sm"
              shape="pill"
              onClick={() => toast(t("profile.messageComingSoon"))}
            >
              <Mail size={15} aria-hidden="true" />
              {t("profile.message")}
            </Button>
          </>
        }
      />

      <StoryList
        stories={items}
        isLoading={stories.isLoading}
        isFetchingNextPage={stories.isFetchingNextPage}
        hasNextPage={stories.hasNextPage}
        fetchNextPage={stories.fetchNextPage}
        empty={
          <EmptyState
            icon={BookOpen}
            title={t("empty.noStories")}
            body={t("empty.authorHasNoStories", { name: profile.full_name })}
          />
        }
      />

      <FollowersModal
        open={followList !== null}
        onClose={() => setFollowList(null)}
        show={followList ?? "followers"}
        author={username}
      />
    </PageContainer>
  );
}
