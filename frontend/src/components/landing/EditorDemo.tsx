import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Bold, Heading2, ImageIcon, Italic, Link2, Quote } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/cn";
import { prefersReducedMotion } from "@/lib/motion";
import { DemoPointer } from "./DemoPointer";
import { POINTER_HIDDEN, type PointerState } from "./pointerState";
import {
  findRange,
  makeBlock,
  segments,
  withKind,
  withMark,
  withText,
  type Block,
  type BlockKind,
  type Mark,
  type Selection,
} from "./editorDoc";
import { graphemes, perform, type Move } from "./humanTyping";
import { useInView } from "./useInView";

type Tool = "bold" | "italic" | "heading" | "quote" | "image" | "link";

const TOOLS: { name: Tool; icon: typeof Bold }[] = [
  { name: "bold", icon: Bold },
  { name: "italic", icon: Italic },
  { name: "heading", icon: Heading2 },
  { name: "quote", icon: Quote },
  { name: "image", icon: ImageIcon },
  { name: "link", icon: Link2 },
];

/** One story's worth of material, from the locale files. */
export interface DemoStory {
  title: string;
  /** The first paragraph is typed with a slip in it: head + slip, then the
      slip is noticed and taken back, then the rest. */
  p1Head: string;
  p1Slip: string;
  p1Rest: string;
  bold: string;
  p2: string;
  italic: string;
  quote: string;
  p3: string;
  link: string;
}

/** The demonstration runs a step quicker than the hero: the hero is one
    sentence being found, this is a page being made, and a page made at a
    thinking pace is a long time to watch. Everything below is scaled by it,
    so the rhythm keeps its shape. */
const TEMPO = 0.78;
/** Milliseconds per grapheme while the hand drags a selection out. */
const DRAG_STEP = 16;
/** How long the finished story is held before it fades for the next one. */
const STORY_HOLD = 3800;

function sleep(ms: number) {
  return new Promise<void>((resolve) => {
    setTimeout(resolve, ms * TEMPO);
  });
}

/** Resolves after React has committed the latest state and the browser has
    laid it out — the earliest moment a rect can be trusted. */
function frame() {
  return new Promise<void>((resolve) => {
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
  });
}

/**
 * A story being written and formatted, by a hand the visitor can watch.
 *
 * Six scenes, each a different operation: the title is selected and made a
 * heading; a phrase is dragged over and made bold; a word is made italic; a
 * line is turned into a quotation; an image is dropped in; a phrase becomes a
 * link. Then the story fades, and a second story with different words plays
 * the same six scenes, and then the first again.
 *
 * Nothing here is faked with pre-positioned targets. The hand's destinations
 * are measured from the live layout after each render — the rect of the
 * selected span, the rect of the toolbar button — so it lands on the right
 * word in either language, at any width, in either direction.
 *
 * The typing itself is the hero's engine, so the hand types the way the hero
 * types: unevenly, and with one slip in the first paragraph.
 */
export function EditorDemo({ stories }: { stories: DemoStory[] }) {
  const { i18n } = useTranslation();
  const { ref: watchRef, inView } = useInView<HTMLDivElement>({ threshold: 0.3 });
  const stageRef = useRef<HTMLDivElement>(null);
  const docRef = useRef<HTMLDivElement>(null);
  const toolRefs = useRef<Partial<Record<Tool, HTMLSpanElement | null>>>({});

  const [reduced] = useState(prefersReducedMotion);
  const [doc, setDoc] = useState<Block[]>(() => (reduced ? finishedStory(stories[0]) : []));
  // The committed document, readable from inside the async runner without
  // going through a state update. Written after every commit.
  const latestDoc = useRef<Block[]>(doc);
  useEffect(() => {
    latestDoc.current = doc;
  });
  const [selection, setSelection] = useState<Selection | null>(null);
  const [typingBlock, setTypingBlock] = useState<number | null>(null);
  const [pressedTool, setPressedTool] = useState<Tool | null>(null);
  const [pointer, setPointer] = useState<PointerState>(POINTER_HIDDEN);
  const [dragging, setDragging] = useState(false);
  const [fading, setFading] = useState(false);

  const rtl = i18n.dir() === "rtl";
  // A language switch must restart with the new words — and only that.
  const storyKey = useMemo(() => stories.map((s) => s.title).join("|"), [stories]);

  useEffect(() => {
    if (!inView || reduced) return;

    let live = true;
    const alive = () => live;

    function stageRect() {
      return stageRef.current?.getBoundingClientRect() ?? new DOMRect();
    }

    /** The edge of a rect at which a selection begins, in reading order. */
    function leadingEdge(rect: DOMRect) {
      return rtl ? rect.right : rect.left;
    }
    function trailingEdge(rect: DOMRect) {
      return rtl ? rect.left : rect.right;
    }

    function selectedSpans(): HTMLElement[] {
      return Array.from(docRef.current?.querySelectorAll<HTMLElement>("[data-sel]") ?? []);
    }

    function movePointer(next: Partial<PointerState>) {
      setPointer((p) => ({ ...p, ...next }));
    }

    function setBlock(index: number, update: (block: Block) => Block) {
      setDoc((current) => {
        const copy = [...current];
        while (copy.length <= index) copy.push(makeBlock());
        copy[index] = update(copy[index]);
        return copy;
      });
    }

    async function type(index: number, moves: Move[]) {
      setTypingBlock(index);
      setBlock(index, (b) => withText(b, ""));
      await perform({
        moves,
        tempo: TEMPO,
        onText: (text) => setBlock(index, (b) => withText(b, text)),
        isLive: alive,
      });
      setTypingBlock(null);
    }

    async function select(index: number, from: number, to: number) {
      // Land the I-beam on the first grapheme.
      setSelection({ block: index, from, to: from + 1 });
      await frame();
      if (!alive()) return;
      const first = selectedSpans()[0];
      if (!first) return;
      const s = stageRect();
      const r = first.getBoundingClientRect();
      await appear({ x: leadingEdge(r) - s.left, y: r.top - s.top + r.height / 2 }, "beam");
      await sleep(620);
      if (!alive()) return;

      // Drag: the selection grows a grapheme at a time and the beam rides its
      // trailing edge. Measured every step, so a wrap onto the next line is
      // followed rather than cut across.
      setDragging(true);
      for (let end = from + 2; end <= to; end += 1) {
        setSelection({ block: index, from, to: end });
        await frame();
        if (!alive()) return;
        const spans = selectedSpans();
        const last = spans[spans.length - 1];
        if (last) {
          const rect = last.getBoundingClientRect();
          const base = stageRect();
          movePointer({
            x: trailingEdge(rect) - base.left,
            y: rect.top - base.top + rect.height / 2,
          });
        }
        await sleep(DRAG_STEP);
      }
      setDragging(false);
      await sleep(280);
    }

    async function press(tool: Tool) {
      const node = toolRefs.current[tool];
      if (!node) return;
      const r = node.getBoundingClientRect();
      const s = stageRect();
      await appear(
        { x: r.left - s.left + r.width / 2 - 3, y: r.top - s.top + r.height / 2 - 2 },
        "arrow"
      );
      await sleep(640);
      if (!alive()) return;
      setPressedTool(tool);
      setPointer((p) => ({ ...p, pressing: true, clickKey: p.clickKey + 1 }));
      await sleep(150);
      if (!alive()) return;
      setPointer((p) => ({ ...p, pressing: false }));
    }

    async function release() {
      await sleep(260);
      setPressedTool(null);
      setSelection(null);
    }

    async function format(index: number, phrase: string, mark: Mark, tool: Tool) {
      const block = await currentBlock(index);
      const range = block ? findRange(block, phrase) : null;
      if (!range) return;
      await select(index, range.from, range.to);
      if (!alive()) return;
      await press(tool);
      if (!alive()) return;
      setBlock(index, (b) => withMark(b, range.from, range.to, mark));
      await release();
    }

    async function reshape(index: number, kind: BlockKind, tool: Tool) {
      const block = await currentBlock(index);
      if (!block) return;
      await select(index, 0, block.chars.length);
      if (!alive()) return;
      await press(tool);
      if (!alive()) return;
      setBlock(index, (b) => withKind(b, kind));
      await release();
    }

    /** The committed block — after a frame, so the last keystroke is in. */
    async function currentBlock(index: number): Promise<Block | undefined> {
      await frame();
      return latestDoc.current[index];
    }

    /** Puts the hand somewhere while invisible, then shows it — so its first
        appearance in a story is a fade, not a swoop in from the corner. */
    async function appear(at: { x: number; y: number }, shape: PointerState["shape"]) {
      setPointer((p) => (p.visible ? { ...p, ...at, shape } : { ...p, ...at, shape, visible: false }));
      await frame();
      setPointer((p) => ({ ...p, visible: true }));
    }

    async function play(story: DemoStory) {
      setFading(false);
      setDoc([]);
      setSelection(null);
      movePointer({ visible: false });
      await sleep(500);
      if (!alive()) return;

      // 1 — the title becomes a heading.
      await type(0, [{ kind: "write", text: story.title }]);
      await sleep(500);
      if (!alive()) return;
      await reshape(0, "heading", "heading");
      await sleep(600);
      if (!alive()) return;

      // 2 — a paragraph, with a slip in it, and a phrase made bold.
      await type(1, [
        { kind: "write", text: story.p1Head },
        { kind: "write", text: story.p1Slip },
        { kind: "dwell", ms: 380 },
        { kind: "unwrite", count: graphemes(story.p1Slip).length },
        { kind: "dwell", ms: 120 },
        { kind: "write", text: story.p1Rest },
      ]);
      await sleep(520);
      if (!alive()) return;
      await format(1, story.bold, "bold", "bold");
      await sleep(600);
      if (!alive()) return;

      // 3 — another paragraph, one word in italics.
      await type(2, [{ kind: "write", text: story.p2 }]);
      await sleep(480);
      if (!alive()) return;
      await format(2, story.italic, "italic", "italic");
      await sleep(600);
      if (!alive()) return;

      // 4 — a line that turns out to be a quotation.
      await type(3, [{ kind: "write", text: story.quote }]);
      await sleep(520);
      if (!alive()) return;
      await reshape(3, "quote", "quote");
      await sleep(600);
      if (!alive()) return;

      // 5 — an image, dropped in after the quotation.
      await press("image");
      if (!alive()) return;
      setDoc((current) => [...current, makeBlock("image")]);
      await release();
      await sleep(700);
      if (!alive()) return;

      // 6 — the last paragraph, and a phrase becomes a link.
      await type(5, [{ kind: "write", text: story.p3 }]);
      await sleep(520);
      if (!alive()) return;
      await format(5, story.link, "link", "link");
      await sleep(300);
      if (!alive()) return;
      movePointer({ visible: false });

      await sleep(STORY_HOLD);
      if (!alive()) return;
      setFading(true);
      await sleep(650);
    }

    async function run() {
      // A breath before the first keystroke, and the earliest state write is
      // on the far side of it.
      await sleep(400);
      let which = 0;
      while (alive()) {
        await play(stories[which % stories.length]);
        which += 1;
      }
    }

    void run();
    return () => {
      live = false;
    };
    // `storyKey` stands in for `stories`: same words, same run.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inView, reduced, rtl, storyKey]);

  return (
    <div ref={watchRef} className="mx-auto max-w-[42rem]">
      <div ref={stageRef} className="glass-frame relative overflow-hidden">
        <div
          aria-hidden="true"
          className="flex items-center gap-1 border-b border-border/60 px-3 py-2"
        >
          {TOOLS.map((tool) => (
            <span
              key={tool.name}
              ref={(node) => {
                toolRefs.current[tool.name] = node;
              }}
              className={cn(
                "flex size-8 items-center justify-center rounded-md text-ink-muted transition-[background-color,color,transform] duration-150",
                pressedTool === tool.name && "demo-tool-pressed"
              )}
            >
              <tool.icon size={15} />
            </span>
          ))}
        </div>

        <div
          ref={docRef}
          dir={rtl ? "rtl" : "ltr"}
          aria-hidden="true"
          className={cn(
            "min-h-[29rem] space-y-3 px-6 py-6 transition-opacity duration-500 sm:min-h-[24rem] sm:px-8",
            fading && "opacity-0"
          )}
        >
          {doc.map((block, index) => (
            <BlockView
              key={`${block.id}-${block.kind}`}
              block={block}
              index={index}
              selection={selection}
              typing={typingBlock === index}
            />
          ))}
        </div>

        {/* While a selection is being dragged out the hand has to keep up
            with it, so the long easing is swapped for a short one. */}
        <DemoPointer state={{ ...pointer, fast: dragging }} />
      </div>
    </div>
  );
}

function BlockView({
  block,
  index,
  selection,
  typing,
}: {
  block: Block;
  index: number;
  selection: Selection | null;
  typing: boolean;
}) {
  if (block.kind === "image") {
    return (
      <div className="notif-land flex h-24 items-center justify-center rounded-lg border border-border/70 bg-surface-subtle bg-[radial-gradient(85%_75%_at_25%_10%,color-mix(in_oklab,var(--c-accent)_22%,transparent),transparent_76%)]">
        <ImageIcon size={22} className="text-ink-muted/50" aria-hidden="true" />
      </div>
    );
  }

  const content = (
    <>
      {segments(block, selection, index).map((segment, i) => {
        let node: ReactNode = segment.text;
        if (segment.marks.includes("link")) {
          node = <span className="text-accent underline underline-offset-[3px]">{node}</span>;
        }
        if (segment.marks.includes("italic")) node = <em>{node}</em>;
        if (segment.marks.includes("bold")) {
          node = <strong className="font-semibold text-ink">{node}</strong>;
        }
        return segment.selected ? (
          <span key={i} data-sel="" className="demo-selection">
            {node}
          </span>
        ) : (
          <span key={i}>{node}</span>
        );
      })}
      {typing && (
        <span className="animate-caret ms-0.5 inline-block h-[1em] w-[2px] rounded-full bg-accent align-[-0.15em]" />
      )}
    </>
  );

  if (block.kind === "heading") {
    return <h4 className="animate-fade-in font-display text-h3 text-ink">{content}</h4>;
  }
  if (block.kind === "quote") {
    return (
      <blockquote className="animate-fade-in border-s-2 border-accent ps-4 text-body-sm italic leading-relaxed text-ink">
        {content}
      </blockquote>
    );
  }
  return <p className="text-body-sm leading-relaxed text-ink-secondary">{content}</p>;
}

/** The end state of a story, for reduced motion: everything applied, no hand. */
function finishedStory(story: DemoStory): Block[] {
  const title = withKind(withText(makeBlock(), story.title), "heading");
  const p1 = withText(makeBlock(), story.p1Head + story.p1Rest);
  const bold = findRange(p1, story.bold);
  const p2 = withText(makeBlock(), story.p2);
  const italic = findRange(p2, story.italic);
  const quote = withKind(withText(makeBlock(), story.quote), "quote");
  const p3 = withText(makeBlock(), story.p3);
  const link = findRange(p3, story.link);
  return [
    title,
    bold ? withMark(p1, bold.from, bold.to, "bold") : p1,
    italic ? withMark(p2, italic.from, italic.to, "italic") : p2,
    quote,
    makeBlock("image"),
    link ? withMark(p3, link.from, link.to, "link") : p3,
  ];
}
