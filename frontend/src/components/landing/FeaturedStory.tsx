import { useMemo } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, ArrowRight, Heart, MessageCircle } from "lucide-react";
import { useTranslation } from "react-i18next";
import { excerpt, readTimeMinutes } from "@/lib/format";
import { mediaUrl } from "@/lib/media";
import { isRtl } from "@/i18n";
import { Avatar, Skeleton } from "@/components/ui";
import { useStories } from "@/hooks/useStories";
import type { Story } from "@/types";
import { Reveal } from "./Reveal";
import { SectionHead } from "./SectionHead";

/**
 * One story, given the whole width.
 *
 * Choosing it by likes and not by recency is deliberate: this is the only
 * story most visitors will look at, so it has to be one that other people
 * already thought was worth something. Recency would put an hour-old draft in
 * the most valuable slot on the site.
 *
 * If there are no published stories the section removes itself. An empty frame
 * that says "featured" with nothing in it is worse than no frame.
 */
export function FeaturedStory() {
  const { t, i18n } = useTranslation();
  const query = useStories("for-you");
  const rtl = isRtl(i18n.resolvedLanguage ?? "en");
  const Arrow = rtl ? ArrowLeft : ArrowRight;

  const stories = useMemo(
    () => query.data?.pages.flatMap((page) => page.results) ?? [],
    [query.data]
  );

  const featured = useMemo<Story | undefined>(() => {
    if (stories.length === 0) return undefined;
    return [...stories].sort(
      (a, b) =>
        b.likes_count - a.likes_count ||
        b.comments_count - a.comments_count ||
        Date.parse(b.created_at) - Date.parse(a.created_at)
    )[0];
  }, [stories]);

  if (query.isLoading) {
    return (
      <div className="mx-auto w-full max-w-[1100px] px-5 py-section md:px-8">
        <Skeleton className="h-72 w-full rounded-xl" />
      </div>
    );
  }

  if (!featured) return null;

  const cover = mediaUrl(featured.cover);
  const rest = stories.length - 1;

  return (
    <div className="mx-auto w-full max-w-[1100px] px-5 py-section md:px-8">
      <SectionHead
        eyebrow={t("landing.featured.eyebrow")}
        title={t("landing.featured.title")}
        body={t("landing.featured.body")}
      />

      <Reveal delay={90}>
        <div className="mt-10">
          <article className="glass-frame group overflow-hidden">
            <Link
              to={`/story/${featured.slug}`}
              className="grid items-stretch gap-0 md:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]"
            >
              <div className="relative aspect-[16/10] overflow-hidden bg-surface-muted md:aspect-auto md:min-h-[19rem]">
                {cover ? (
                  <img
                    src={cover}
                    alt=""
                    loading="lazy"
                    decoding="async"
                    className="absolute inset-0 size-full object-cover transition-transform duration-[900ms] ease-out group-hover:scale-[1.04]"
                  />
                ) : (
                  // No cover is a normal state, not a broken one: the plane
                  // stands in for the image rather than leaving a grey hole.
                  <div className="absolute inset-0 bg-panel">
                    <div className="absolute inset-0 bg-[radial-gradient(70%_60%_at_30%_20%,color-mix(in_oklab,var(--c-accent)_28%,transparent),transparent_70%)]" />
                  </div>
                )}
              </div>

              <div className="flex flex-col justify-center gap-4 p-6 sm:p-9">
                <h3 className="font-display text-h2 text-ink transition-colors duration-200 group-hover:text-accent">
                  {featured.title || excerpt(featured.content, 80)}
                </h3>

                <p className="text-body-sm leading-relaxed text-ink-muted">
                  {excerpt(featured.content, 150)}
                </p>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                  <span className="flex items-center gap-2">
                    <Avatar
                      src={mediaUrl(featured.avatar)}
                      name={featured.full_name || featured.username}
                      size="sm"
                      verified={featured.is_verified}
                      badgeRing="text-surface"
                    />
                    <span className="text-label text-ink">
                      {featured.full_name || featured.username}
                    </span>
                  </span>

                  <span className="flex items-center gap-3 text-caption text-ink-muted">
                    <span>{t("common.minRead", { count: readTimeMinutes(featured.content) })}</span>
                    <span className="flex items-center gap-1">
                      <Heart size={13} aria-hidden="true" />
                      {featured.likes_count}
                    </span>
                    <span className="flex items-center gap-1">
                      <MessageCircle size={13} aria-hidden="true" />
                      {featured.comments_count}
                    </span>
                  </span>
                </div>
              </div>
            </Link>
          </article>
        </div>
      </Reveal>

      {rest > 0 && (
        <Reveal delay={200} className="mt-6 text-center">
          <Link
            to="/explore"
            className="inline-flex items-center gap-2 text-label text-accent transition-colors duration-150 hover:text-accent-hover"
          >
            {t("landing.featured.more", { count: rest })}
            <Arrow size={15} aria-hidden="true" />
          </Link>
        </Reveal>
      )}
    </div>
  );
}
