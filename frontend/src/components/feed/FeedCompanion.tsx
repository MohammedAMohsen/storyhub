import { useMemo, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/cn";
import { Avatar, Chip } from "@/components/ui";
import { FollowButton } from "@/components/profile/FollowButton";
import { useProfileLink } from "@/lib/profileLink";
import { useCategoryLabel } from "@/lib/categoryLabel";
import { useAuthStore } from "@/store/authStore";
import { QuietCorner } from "./QuietCorner";
import type { Story } from "@/types";

const MAX_CATEGORIES = 4;
const MAX_TAGS = 7;
// Six, not three. Three was sized for today's six-writer site; on a feed page
// of ten stories from ten different writers a list of three is a keyhole, and
// the section's whole job is to widen who the reader can find.
const MAX_AUTHORS = 7;

// A place in this list is prominence, and prominence has to be earned. The
// door is response from readers, not output: likes carry a unique constraint
// on (user, object), so each one is a distinct person. Comments are
// deliberately not counted — nothing stops a writer commenting on their own
// story as often as they like.
//
// The number is measured against a writer's BEST story here, never the sum of
// them — see `bestLikes` below for why.
const MIN_LIKES_TO_SUGGEST = 3;

/**
 * A short accent rule before each label. The labels themselves are small and
 * grey on purpose: they name the section without competing with it.
 */
function SectionLabel({ children }: { children: ReactNode }) {
  return (
    <h2 className="mb-3 flex items-center gap-2 text-caption font-semibold uppercase tracking-[0.18em] text-ink-muted">
      <span aria-hidden="true" className="h-px w-4 shrink-0 bg-accent/60" />
      {children}
    </h2>
  );
}

function Divider() {
  return <span aria-hidden="true" className="my-7 block h-px bg-border" />;
}

interface FeedAuthor {
  username: string;
  fullName: string;
  avatar: string | null;
  isVerified: boolean;
  stories: number;
  /** Likes on this writer's single best story in the loaded feed. */
  bestLikes: number;
  /** Position of this writer's first story in the feed — the recency tiebreak. */
  firstSeen: number;
}

/** What the loaded feed is actually made of — derived, never fetched. */
function useFeedFacets(stories: Story[], viewer: string | undefined) {
  return useMemo(() => {
    const categories = new Map<string, number>();
    // The slug for each category name seen — the chip's label is the name,
    // its link is the slug.
    const categorySlugs = new Map<string, string>();
    const tags = new Map<string, number>();
    const authors = new Map<string, FeedAuthor>();

    stories.forEach((story, position) => {
      if (story.category) {
        categories.set(story.category, (categories.get(story.category) ?? 0) + 1);
        if (story.category_slug) categorySlugs.set(story.category, story.category_slug);
      }
      for (const tag of story.tags ?? []) tags.set(tag, (tags.get(tag) ?? 0) + 1);

      // Only writers the reader is meeting but has not followed. Someone
      // already followed is not a suggestion, and neither is yourself.
      if (story.is_following || story.username === viewer) return;
      const existing = authors.get(story.username);
      if (existing) {
        existing.stories += 1;
        existing.bestLikes = Math.max(existing.bestLikes, story.likes_count);
      } else {
        authors.set(story.username, {
          username: story.username,
          fullName: story.full_name,
          avatar: story.avatar,
          isVerified: story.is_verified,
          stories: 1,
          bestLikes: story.likes_count,
          firstSeen: position,
        });
      }
    });

    const rank = (map: Map<string, number>, limit: number) =>
      [...map.entries()].sort((a, b) => b[1] - a[1]).slice(0, limit);

    return {
      categories: rank(categories, MAX_CATEGORIES).map(
        ([name, count]) => [name, count, categorySlugs.get(name) ?? ""] as const
      ),
      tags: rank(tags, MAX_TAGS),
      // Two separate mechanisms, and keeping them separate is the point.
      //
      // THE GATE — who may appear at all:
      //   readers have answered their work here, or their identity is
      //   verified. Ordering alone was never enough: the list ranked writers
      //   but admitted every one of them, so a first-ever story from an
      //   account created minutes ago took a prominent slot beside a writer
      //   people actually read. A place here is an endorsement, and an
      //   endorsement has to be earned by something.
      //
      //   The gate is response, not output. "Publish N stories first" is
      //   cheaper to satisfy than to earn — three empty posts in five minutes
      //   and the reward is a place on the home page, which is an incentive to
      //   spam built on purpose. It also excludes the wrong person: one story
      //   that readers genuinely read would fail it, while three nobody opened
      //   would pass.
      //
      // THE ORDER — among those who qualify:
      //   most-answered first, then most recent.
      //
      //   Ordering by position alone was correct for a site with six writers
      //   and silently wrong for one with six thousand: the feed is
      //   newest-first, so position IS recency, and at that size the rule
      //   reduces to "whoever published last is most prominent" — exactly what
      //   this section must never do.
      //   The measure is the BEST story, not the sum of them. Summing let
      //   output back in through a side door: five stories with one like each
      //   reached the same total as one story five people wanted to read, and
      //   the gate exists precisely to tell those two apart.
      //
      //   Nor is it the latest story, which sounds fairer and is worse: a
      //   writer whose piece did well yesterday would be dropped the moment
      //   they published again, because the new one has no likes yet. That
      //   makes publishing a penalty — the one act this section should never
      //   discourage.
      authors: [...authors.values()]
        .filter((author) => author.bestLikes >= MIN_LIKES_TO_SUGGEST || author.isVerified)
        .sort((a, b) => b.bestLikes - a.bestLikes || a.firstSeen - b.firstSeen)
        .slice(0, MAX_AUTHORS),
    };
  }, [stories, viewer]);
}

/**
 * The column beside the feed.
 *
 * It exists because the reading column had a navigation rail anchoring its
 * start edge and nothing at all on the other side, so it read as sliding off
 * the page rather than sitting in it — at 1920px the page was 55% margin.
 *
 * Every section here is either local text or derived from stories the feed has
 * already fetched, so the column costs no extra request. The rule that shaped
 * it: a column that is sometimes empty is worse than no column, so anything
 * that could come back with nothing is not allowed to be the only thing in it.
 */
export function FeedCompanion({ stories, className }: { stories: Story[]; className?: string }) {
  const { t } = useTranslation();
  const categoryLabel = useCategoryLabel();
  const viewer = useAuthStore((state) => state.user?.username);
  const profileLink = useProfileLink();
  const { categories, tags, authors } = useFeedFacets(stories, viewer);
  const hasFacets = categories.length > 0 || tags.length > 0;
  // Shown to signed-out visitors too. Hiding it was the wrong call: the follow
  // control sends them to /follow-required, so the moment a visitor wants more
  // of a writer is exactly the moment worth asking them to sign up. That is a
  // conversion path, not an advertisement.
  const showAuthors = authors.length > 0;

  return (
    <aside
      aria-label={t("feed.companionLabel")}
      className={cn("relative ps-8 pt-1", className)}
    >
      {/* The margin rule. A printed page separates the margin from the text
          block with a hairline; the gradient keeps it from reading as a hard
          border, which would turn the column back into a box.

          It is deliberately static. A scroll-position marker used to ride it,
          which was wrong twice: the browser's own scrollbar already reports
          position, and the feed loads more pages as you go — so a progress
          indicator against a target that keeps moving away is not just
          redundant, it is false. */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-2 start-0 w-px bg-gradient-to-b from-transparent via-border to-transparent"
      />

      {/* Sticky, and scrollable on its own: taller than the viewport it
          used to show its tail only once the feed itself ran out. It keeps
          no visible scrollbar — a margin column with a scrollbar is a box
          again — but the wheel and a finger still move it. */}
      {/* The quiet corner's quotation mark hangs 1.75rem above its section
          (`-top-7`); a scroll box clips whatever is outside it, so the box
          starts that much higher and pads by the same amount — the content
          sits exactly where it did, and the mark has room. */}
      <div className="sticky top-13 flex max-h-[calc(100vh-3.25rem)] flex-col overflow-y-auto pb-6 pt-7 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <div className="animate-fade-in">
          <QuietCorner />
        </div>

        {hasFacets && (
          <div className="animate-fade-in" style={{ animationDelay: "80ms" }}>
            <Divider />
            <SectionLabel>{t("feed.companionInThisFeed")}</SectionLabel>
            {/* Horizontal and vertical gaps do different jobs here. Tight across
                keeps chips reading as one row; the same 6px down the page
                left the rows touching, so only that axis opens. */}
            <div className="flex flex-wrap gap-x-1.5 gap-y-2">
              {categories.map(([name, , slug]) => (
                <Chip key={name} variant="accent" to={`/?category=${encodeURIComponent(slug)}`}>
                  {categoryLabel(name)}
                </Chip>
              ))}
              {tags.map(([name]) => (
                <Chip key={name} variant="outline" to={`/?tag=${encodeURIComponent(name)}`}>
                  <bdi>#{name}</bdi>
                </Chip>
              ))}
            </div>
          </div>
        )}

        {showAuthors && (
          <div className="animate-fade-in" style={{ animationDelay: "160ms" }}>
            <Divider />
            <SectionLabel>{t("feed.companionWriters")}</SectionLabel>
            <ul className="flex flex-col gap-5">
              {authors.map((author) => (
                <li key={author.username} className="flex items-center gap-2.5">
                  <Link
                    to={profileLink(author.username)}
                    className="group flex min-w-0 flex-1 items-center gap-2.5"
                  >
                    <Avatar
                      src={author.avatar}
                      name={author.fullName}
                      size="sm"
                      verified={author.isVerified}
                      badgeRing="text-canvas"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-body-sm font-semibold text-ink transition-colors duration-150 group-hover:text-accent">
                        <bdi>{author.fullName}</bdi>
                      </span>
                      <span className="block truncate text-caption text-ink-muted">
                        {t("feed.companionStoryCount", { count: author.stories })}
                      </span>
                    </span>
                  </Link>
                  <FollowButton
                    username={author.username}
                    isFollowing={false}
                    appearance="inline"
                  />
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </aside>
  );
}
