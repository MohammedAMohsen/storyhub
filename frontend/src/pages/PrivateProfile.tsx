import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Bookmark, CalendarDays, Heart, MapPin, Pencil, Settings } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button, EmptyState, IconButton, Skeleton, Tab, TabList, TabPanel, Tabs } from "@/components/ui";
import { PageContainer } from "@/components/PageContainer";
import { PageMeta } from "@/components/PageMeta";
import { ProfileHeader } from "@/components/profile/ProfileHeader";
import { FollowersModal } from "@/components/profile/FollowersModal";
import { StoryList } from "@/components/story/StoryList";
import { usePrivateProfile } from "@/hooks/useProfile";
import { useMyStories } from "@/hooks/useMyStories";
import { useLikedStories } from "@/hooks/useLikedStories";
import { useBookmarks } from "@/hooks/useBookmarks";
import { useAuthStore } from "@/store/authStore";
import { fullDate } from "@/lib/format";

type Tab = "stories" | "about" | "likes" | "saved";

export function PrivateProfile() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const [tab, setTab] = useState<Tab>("stories");
  const [followList, setFollowList] = useState<"followers" | "following" | null>(null);

  const { data: profile, isLoading } = usePrivateProfile();
  const published = useMyStories("Published");
  const liked = useLikedStories(tab === "likes");
  const saved = useBookmarks();

  if (isLoading || !profile) {
    return (
      <PageContainer>
        <div role="status" aria-busy="true" className="flex flex-col gap-4">
          <Skeleton className="h-56 rounded-lg" />
          <Skeleton className="h-32 rounded-lg" />
        </div>
      </PageContainer>
    );
  }

  return (
    <PageContainer>
      <PageMeta title={t("nav.profile")} noIndex />

      <ProfileHeader
        name={user?.full_name ?? ""}
        username={user?.username}
        avatar={profile.avatar}
        cover={profile.cover}
        bio={profile.bio}
        verified={profile.is_identity_verified}
        storyCount={profile.story_count}
        followerCount={profile.followers_count}
        followingCount={profile.following_count}
        links={{ website: profile.website, github: profile.github, linkedin: profile.linkedin }}
        onShowFollowers={() => setFollowList("followers")}
        onShowFollowing={() => setFollowList("following")}
        privateMeta={
          <>
            {profile.location && (
              <span className="inline-flex items-center gap-1.5" title={t("profile.privateHint")}>
                <MapPin size={16} aria-hidden="true" />
                <bdi>{profile.location}</bdi>
              </span>
            )}
            {profile.birth_date && (
              <span className="inline-flex items-center gap-1.5" title={t("profile.privateHint")}>
                <CalendarDays size={16} aria-hidden="true" />
                {fullDate(profile.birth_date)}
              </span>
            )}
          </>
        }
        actions={
          <>
            <Button size="sm" shape="pill" onClick={() => navigate("/settings")}>
              <Pencil size={15} aria-hidden="true" />
              {t("profile.editProfile")}
            </Button>
            <IconButton
              label={t("nav.settings")}
              variant="subtle"
              size="sm"
              onClick={() => navigate("/settings")}
            >
              <Settings size={16} aria-hidden="true" />
            </IconButton>
          </>
        }
      />

      <Tabs value={tab} onValueChange={(value) => setTab(value as Tab)}>
        <TabList label={t("nav.profile")} className="mb-6">
          <Tab value="stories">{t("profile.stories")}</Tab>
          <Tab value="about">{t("profile.about")}</Tab>
          <Tab value="likes">{t("profile.likes")}</Tab>
          <Tab value="saved">{t("profile.saved")}</Tab>
        </TabList>

        <TabPanel value="stories">
          <StoryList
            stories={published.data?.pages.flatMap((page) => page.results) ?? []}
            isLoading={published.isLoading}
            isFetchingNextPage={published.isFetchingNextPage}
            hasNextPage={published.hasNextPage}
            fetchNextPage={published.fetchNextPage}
            empty={<EmptyState icon={Pencil} title={t("empty.noStories")} body={t("empty.noStoriesBody")} />}
          />
        </TabPanel>

        <TabPanel value="about">
          {profile.bio ? (
            <div className="rounded-lg border border-border bg-surface p-5">
              <p dir="auto" className="whitespace-pre-line text-body-sm leading-relaxed text-ink-secondary">
                {profile.bio}
              </p>
            </div>
          ) : (
            <EmptyState
              icon={Pencil}
              title={t("empty.noBio")}
              body={t("empty.noBioBody")}
              action={
                <Button variant="secondary" shape="pill" onClick={() => navigate("/settings")}>
                  {t("profile.editProfile")}
                </Button>
              }
            />
          )}
        </TabPanel>

        <TabPanel value="likes">
          <StoryList
            stories={liked.data?.pages.flatMap((page) => page.results) ?? []}
            isLoading={liked.isLoading}
            isFetchingNextPage={liked.isFetchingNextPage}
            hasNextPage={liked.hasNextPage}
            fetchNextPage={liked.fetchNextPage}
            empty={<EmptyState icon={Heart} title={t("empty.noLikes")} body={t("empty.noLikesBody")} />}
          />
        </TabPanel>

        <TabPanel value="saved">
          <StoryList
            stories={saved.data?.pages.flatMap((page) => page.results.map((b) => b.story)) ?? []}
            isLoading={saved.isLoading}
            isFetchingNextPage={saved.isFetchingNextPage}
            hasNextPage={saved.hasNextPage}
            fetchNextPage={saved.fetchNextPage}
            empty={<EmptyState icon={Bookmark} title={t("empty.noSaved")} body={t("empty.noSavedBody")} />}
          />
        </TabPanel>
      </Tabs>

      <FollowersModal
        open={followList !== null}
        onClose={() => setFollowList(null)}
        show={followList ?? "followers"}
      />
    </PageContainer>
  );
}
