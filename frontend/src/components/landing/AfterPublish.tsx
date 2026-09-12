import { useEffect, useRef, useState } from "react";
import { Bell, Bookmark, Check, Heart, MessageCircle, UserPlus } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/cn";
import { prefersReducedMotion } from "@/lib/motion";
import { DemoPointer } from "./DemoPointer";
import { POINTER_HIDDEN, type PointerState } from "./pointerState";
import { Reveal } from "./Reveal";
import { SectionHead } from "./SectionHead";
import { useInView } from "./useInView";

const FEED = [
  { key: "like1", icon: Heart, tone: "danger" },
  { key: "comment", icon: MessageCircle, tone: "accent" },
  { key: "follow", icon: UserPlus, tone: "accent" },
  { key: "save", icon: Bookmark, tone: "accent" },
  { key: "like2", icon: Heart, tone: "danger" },
] as const;

/**
 * The gaps between arrivals, in milliseconds — and they shorten.
 *
 * A constant interval reads as a list being populated by a script. An
 * accelerating one reads as word getting round: the first response takes a
 * while because one person had to find the story, and by the fifth they are
 * arriving on top of each other.
 */
const ARRIVALS = [780, 600, 450, 350, 280];

/** How long the read state is held before the loop starts over. */
const READ_HOLD = 3400;

function sleep(ms: number) {
  return new Promise<void>((resolve) => {
    setTimeout(resolve, ms);
  });
}

/**
 * Five notifications arrive unread. A hand appears, travels to the bell,
 * presses it, and they are read. Then it happens again.
 *
 * The one thing being demonstrated is that these are *notifications* — things
 * that wait for you and then stop waiting — and the only way to show that is
 * to show someone attending to them. The pointer is the same one the editor
 * demonstration uses; its co-ordinates come from the live layout, so it lands
 * on the bell wherever the bell is.
 */
export function AfterPublish() {
  const { t } = useTranslation();
  const { ref: watchRef, inView } = useInView<HTMLDivElement>({ threshold: 0.35 });
  const stageRef = useRef<HTMLDivElement>(null);
  const bellRef = useRef<HTMLSpanElement>(null);

  const [reduced] = useState(prefersReducedMotion);
  const [arrived, setArrived] = useState(reduced ? FEED.length : 0);
  const [read, setRead] = useState(false);
  const [pointer, setPointer] = useState<PointerState>(POINTER_HIDDEN);

  useEffect(() => {
    if (!inView || reduced) return;

    let live = true;
    const alive = () => live;

    // Stage-relative centre of an element — where the hand should land.
    function centreOf(node: HTMLElement | null) {
      const stage = stageRef.current;
      if (!node || !stage) return null;
      const a = node.getBoundingClientRect();
      const b = stage.getBoundingClientRect();
      return { x: a.left - b.left + a.width / 2, y: a.top - b.top + a.height / 2 };
    }

    async function run() {
      while (alive()) {
        setArrived(0);
        setRead(false);
        setPointer(POINTER_HIDDEN);

        // One chained wait per arrival, so the rhythm survives a backgrounded
        // tab instead of dumping the remainder at once when it returns.
        for (let index = 0; index < FEED.length; index += 1) {
          await sleep(ARRIVALS[index]);
          if (!alive()) return;
          setArrived(index + 1);
        }

        await sleep(1000);
        if (!alive()) return;

        // The hand enters low in the list and travels to the bell.
        const stage = stageRef.current;
        const bell = centreOf(bellRef.current);
        if (!stage || !bell) return;
        const start = { x: stage.clientWidth * 0.62, y: stage.clientHeight * 0.82 };
        setPointer({ ...POINTER_HIDDEN, ...start, visible: true });
        await sleep(80);
        if (!alive()) return;
        setPointer((p) => ({ ...p, x: bell.x + 2, y: bell.y + 3 }));
        await sleep(700);
        if (!alive()) return;

        setPointer((p) => ({ ...p, pressing: true, clickKey: p.clickKey + 1 }));
        await sleep(140);
        if (!alive()) return;
        setRead(true);
        setPointer((p) => ({ ...p, pressing: false }));

        await sleep(READ_HOLD);
        if (!alive()) return;
        setPointer((p) => ({ ...p, visible: false }));
        await sleep(900);
      }
    }

    void run();
    return () => {
      live = false;
    };
  }, [inView, reduced]);

  const unreadCount = read ? 0 : arrived;

  return (
    <div className="mx-auto w-full max-w-[1100px] px-5 py-section md:px-8">
      <SectionHead
        eyebrow={t("landing.notify.eyebrow")}
        title={t("landing.notify.title")}
        body={t("landing.notify.body")}
      />

      <Reveal delay={90} className="mx-auto mt-12 max-w-[34rem]">
        <div ref={stageRef} className="glass-frame relative overflow-hidden">
          {/* The moment of publishing — the thing every arrival below is a
              consequence of. */}
          <div className="flex items-center gap-3 border-b border-border/60 px-5 py-4">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-success-subtle text-success">
              <Check size={16} aria-hidden="true" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-label text-ink">
                {t("landing.notify.published")}
              </span>
              <span className="block truncate text-caption text-ink-muted">
                {t("landing.editor.storyTitle")}
              </span>
            </span>

            <span
              ref={bellRef}
              className={cn(
                "relative flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3 transition-colors duration-300",
                unreadCount > 0
                  ? "border-accent/40 bg-accent-subtle text-accent-on-subtle"
                  : "border-border text-ink-muted"
              )}
            >
              <Bell size={16} aria-hidden="true" />
              <span
                key={unreadCount}
                className={cn(
                  "min-w-5 rounded-full px-1.5 text-center text-caption font-semibold tabular-nums",
                  unreadCount > 0
                    ? "animate-scale-in bg-accent text-accent-contrast"
                    : "animate-scale-in bg-surface-muted text-ink-muted"
                )}
              >
                {unreadCount}
              </span>
            </span>
          </div>

          <div ref={watchRef} className="min-h-[16.5rem] divide-y divide-border/50">
            {FEED.map((item, index) =>
              index < arrived ? (
                <div
                  key={item.key}
                  className={cn(
                    "notif-land flex items-center gap-3 px-5 py-3.5 transition-colors duration-500",
                    !read && "bg-accent-subtle/35"
                  )}
                >
                  <span className="relative flex size-9 shrink-0 items-center justify-center">
                    {/* One ring, on the newest arrival only. */}
                    {!read && index === arrived - 1 && (
                      <span
                        aria-hidden="true"
                        className="notif-ping absolute inset-0 rounded-full border border-accent"
                      />
                    )}
                    <span
                      className={cn(
                        "flex size-9 items-center justify-center rounded-full",
                        item.tone === "danger"
                          ? "bg-danger-subtle text-danger"
                          : "bg-accent-subtle text-accent-on-subtle"
                      )}
                    >
                      <item.icon size={15} aria-hidden="true" />
                    </span>
                  </span>

                  <p className="min-w-0 flex-1 truncate text-body-sm text-ink-secondary">
                    <span className="font-semibold text-ink">
                      {t(`landing.notify.items.${item.key}.name`)}
                    </span>{" "}
                    {t(`landing.notify.items.${item.key}.text`)}
                  </p>

                  {/* The unread mark. It leaves with a fade rather than a
                      cut, which is what makes "read" feel like an event. */}
                  <span
                    aria-hidden="true"
                    className={cn(
                      "size-2 shrink-0 rounded-full bg-accent transition-opacity duration-500",
                      read && "opacity-0"
                    )}
                  />
                </div>
              ) : (
                // The slot is held from the first paint, so nothing below the
                // panel shifts as the arrivals land.
                <div key={item.key} className="h-[3.9rem]" aria-hidden="true" />
              )
            )}
          </div>

          <DemoPointer state={pointer} />
        </div>
      </Reveal>
    </div>
  );
}
