import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/cn";
import { prefersReducedMotion } from "@/lib/motion";
import { Button } from "@/components/ui";
import { ProfileHeader } from "@/components/profile/ProfileHeader";
import avatarAsset from "@/assets/landing/writer-avatar.webp";
import coverAsset from "@/assets/landing/writer-cover.webp";
import { DemoPointer } from "./DemoPointer";
import { POINTER_HIDDEN, type PointerState } from "./pointerState";
import { Reveal } from "./Reveal";
import { SectionHead } from "./SectionHead";
import { useInView } from "./useInView";

/** The header resolves picture paths against the API, where uploads live.
    These two are bundled with the page, so they are made absolute against
    this origin first and pass through untouched. */
const avatar = new URL(avatarAsset, window.location.href).href;
const cover = new URL(coverAsset, window.location.href).href;

/** Where the followers count climbs to before the visitor's own press. */
const FOLLOWERS = 128;
const FOLLOWING = 41;
const STORIES = 23;

/** The writer on the card. A fictional one, on purpose: the counts, the face
    and the cover are all invented, and for a while they sat under the owner's
    real name and handle — one screen above a footer link to his real page,
    which has neither 23 stories nor 128 followers. A demonstration attached to
    a real person reads as a claim about that person; attached to nobody, it
    reads as what it is. The name lives in the locale files, next to the bio. */
const WRITER_HANDLE = "adam";

function sleep(ms: number) {
  return new Promise<void>((resolve) => {
    setTimeout(resolve, ms);
  });
}

/**
 * A writer's page, as the readers see it — and one of them arriving.
 *
 * This is the real `ProfileHeader`, the component the profile page itself is
 * drawn with, so the cover, the avatar ring, the badge and the counts are the
 * genuine article and cannot drift from it.
 *
 * The pictures are shipped with the page, not fetched from an account. The
 * first version borrowed the site account's avatar and cover over the API,
 * which meant the card looked however that account happened to look on the
 * deployed site — and cost every visitor its 4 MB cover. This card is a
 * demonstration, like its counts, and everything in it is fixed: two
 * illustrations, resized to what the header actually draws.
 *
 * It plays once, and only once the card is mostly on screen. The first
 * version looped and began the moment a third of the section appeared — so
 * by the time a reader had scrolled to the card, the stories had already
 * arrived, the count had already climbed, and all that was left to see was a
 * hand pressing a button. Now the card waits for the reader, and each beat
 * is slow enough to be a beat: the stories count, then the followers climb,
 * then the reader presses Follow and a +1 lifts off the number.
 *
 * The badge is present from the first frame. It is not shown arriving as a
 * reward for the numbers, because that is not how verification is granted.
 */
export function WriterProfile() {
  const { t } = useTranslation();
  const { ref: stageRef, inView } = useInView<HTMLDivElement>({ threshold: 0.6 });
  const followRef = useRef<HTMLButtonElement>(null);

  const [reduced] = useState(prefersReducedMotion);
  const [stories, setStories] = useState(reduced ? STORIES : 0);
  const [followers, setFollowers] = useState(reduced ? FOLLOWERS : 0);
  const [following, setFollowing] = useState(false);
  const [pointer, setPointer] = useState<PointerState>(POINTER_HIDDEN);
  const [plusOne, setPlusOne] = useState<{ x: number; y: number } | null>(null);

  const name = t("landing.writer.name");
  const followersLabel = t("profile.followers");

  const runOnce = useRef(false);

  useEffect(() => {
    if (!inView || reduced || runOnce.current) return;
    runOnce.current = true;

    let live = true;
    let finished = false;
    const alive = () => live;

    function centreOf(node: HTMLElement | null) {
      const stage = stageRef.current;
      if (!node || !stage) return null;
      const a = node.getBoundingClientRect();
      const b = stage.getBoundingClientRect();
      return { x: a.left - b.left + a.width / 2, y: a.top - b.top + a.height / 2 };
    }

    /** The followers count in the real header, found by its label. */
    function followersNode(): HTMLElement | null {
      const stage = stageRef.current;
      if (!stage) return null;
      return (
        Array.from(stage.querySelectorAll<HTMLElement>("button")).find((node) =>
          node.textContent?.includes(followersLabel)
        ) ?? null
      );
    }

    async function run() {
      await sleep(700);
      if (!alive()) return;

      // The stories climb first — a shorter run than the followers, so the
      // two counters read as two events and not one.
      const storySteps = 22;
      for (let step = 1; step <= storySteps; step += 1) {
        const eased = 1 - Math.pow(1 - step / storySteps, 3);
        setStories(Math.max(1, Math.round(STORIES * eased)));
        await sleep(58);
        if (!alive()) return;
      }
      await sleep(500);
      if (!alive()) return;

      // The followers climb, easing out, over a little more than two seconds —
      // and the word beside the number breathes while it does, so the eye is
      // told where to look. The classes go straight onto the real header's
      // button: its own className never changes, so React leaves them be.
      const counterNode = followersNode();
      counterNode?.classList.add("count-live");
      const steps = 44;
      for (let step = 1; step <= steps; step += 1) {
        const eased = 1 - Math.pow(1 - step / steps, 3);
        setFollowers(Math.round(FOLLOWERS * eased));
        await sleep(52);
        if (!alive()) return;
      }
      counterNode?.classList.remove("count-live");
      await sleep(1100);
      if (!alive()) return;

      // A reader arrives and presses Follow.
      const stage = stageRef.current;
      const target = centreOf(followRef.current);
      if (!stage || !target) return;
      setPointer({
        ...POINTER_HIDDEN,
        x: stage.clientWidth * 0.5,
        y: stage.clientHeight * 0.85,
        visible: true,
      });
      await sleep(120);
      if (!alive()) return;
      setPointer((p) => ({ ...p, x: target.x + 6, y: target.y + 4 }));
      await sleep(760);
      if (!alive()) return;
      setPointer((p) => ({ ...p, pressing: true, clickKey: p.clickKey + 1 }));
      await sleep(150);
      if (!alive()) return;
      setFollowing(true);
      setFollowers(FOLLOWERS + 1);
      setPointer((p) => ({ ...p, pressing: false }));

      // And the +1 lifts off the number it just changed, which pops with it.
      const popNode = followersNode();
      popNode?.classList.add("count-pop");
      const counter = centreOf(popNode);
      if (counter) setPlusOne({ x: counter.x, y: counter.y - 14 });
      await sleep(1600);
      if (!alive()) return;
      setPlusOne(null);
      popNode?.classList.remove("count-pop");
      await sleep(900);
      if (!alive()) return;
      setPointer((p) => ({ ...p, visible: false }));
      finished = true;
    }

    void run();
    return () => {
      live = false;
      // Torn down before it finished — StrictMode's rehearsal mount, or a
      // language change — so the next effect run is allowed to play it.
      if (!finished) runOnce.current = false;
    };
  }, [inView, reduced, followersLabel, stageRef]);

  return (
    <div className="mx-auto w-full max-w-[1100px] px-5 py-section md:px-8">
      <SectionHead
        eyebrow={t("landing.writer.eyebrow")}
        title={t("landing.writer.title")}
        body={t("landing.writer.body")}
      />

      <Reveal delay={90} className="mx-auto mt-12 max-w-[38rem]">
        <div
          ref={stageRef}
          className={cn(
            "glass-frame relative overflow-hidden",
            // The real header brings its own card edge; here the glass is the
            // card, so its border and its bottom margin step aside.
            "[&>div>header]:mb-0 [&>div>header]:rounded-none [&>div>header]:border-0 [&>div>header]:bg-transparent"
          )}
        >
          <div className="pointer-events-none">
            <ProfileHeader
              name={name}
              username={WRITER_HANDLE}
              avatar={avatar}
              cover={cover}
              bio={t("landing.writer.bio")}
              verified
              storyCount={stories}
              followerCount={followers}
              followingCount={FOLLOWING}
              onShowFollowers={() => {}}
              onShowFollowing={() => {}}
              actions={
                <Button
                  ref={followRef}
                  shape="pill"
                  variant={following ? "secondary" : "primary"}
                  className="min-w-24"
                  tabIndex={-1}
                  aria-hidden="true"
                >
                  {following ? t("story.following") : t("story.follow")}
                </Button>
              }
            />
          </div>

          {plusOne && (
            <span
              aria-hidden="true"
              className="plus-one pointer-events-none absolute rounded-full bg-accent px-2 py-0.5 text-caption font-semibold text-accent-contrast"
              style={{ left: plusOne.x, top: plusOne.y }}
            >
              +1
            </span>
          )}

          <DemoPointer state={pointer} />
        </div>
      </Reveal>
    </div>
  );
}
