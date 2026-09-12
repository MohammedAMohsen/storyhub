import { graphemes } from "./humanTyping";

/**
 * The tiny document model behind the editor demonstration.
 *
 * One grapheme per cell, with that grapheme's marks beside it. It is the
 * least clever representation possible, and that is the point: applying a
 * mark to a range is a loop, rendering is a grouping pass, and combining
 * marks in Arabic are never split from their letters because they were never
 * separate cells to begin with. A run-based model would be more compact and
 * would need a splitter — for a document that is never longer than five
 * lines, compactness buys nothing.
 */
export type Mark = "bold" | "italic" | "link";
export type BlockKind = "paragraph" | "heading" | "quote" | "image";

export interface Block {
  id: number;
  kind: BlockKind;
  chars: string[];
  marks: Mark[][];
}

export interface Selection {
  block: number;
  from: number;
  /** Exclusive. */
  to: number;
}

let nextId = 1;

export function makeBlock(kind: BlockKind = "paragraph"): Block {
  return { id: nextId++, kind, chars: [], marks: [] };
}

/** Replaces the block's text, keeping no marks — this is what typing does. */
export function withText(block: Block, text: string): Block {
  const chars = graphemes(text);
  return { ...block, chars, marks: chars.map(() => []) };
}

export function withMark(block: Block, from: number, to: number, mark: Mark): Block {
  const marks = block.marks.map((existing, index) =>
    index >= from && index < to && !existing.includes(mark) ? [...existing, mark] : existing
  );
  return { ...block, marks };
}

export function withKind(block: Block, kind: BlockKind): Block {
  return { ...block, kind };
}

/** Grapheme offsets of `phrase` inside the block, or null if it is not there. */
export function findRange(block: Block, phrase: string): { from: number; to: number } | null {
  const needle = graphemes(phrase);
  const haystack = block.chars;
  outer: for (let start = 0; start + needle.length <= haystack.length; start += 1) {
    for (let offset = 0; offset < needle.length; offset += 1) {
      if (haystack[start + offset] !== needle[offset]) continue outer;
    }
    return { from: start, to: start + needle.length };
  }
  return null;
}

interface Segment {
  text: string;
  marks: Mark[];
  selected: boolean;
}

/**
 * Groups adjacent cells that would render identically, so a five-line block
 * becomes a handful of spans rather than a span per letter.
 */
export function segments(block: Block, selection: Selection | null, blockIndex: number): Segment[] {
  const out: Segment[] = [];
  const selected = (index: number) =>
    selection !== null &&
    selection.block === blockIndex &&
    index >= selection.from &&
    index < selection.to;

  block.chars.forEach((char, index) => {
    const marks = block.marks[index];
    const isSelected = selected(index);
    const last = out[out.length - 1];
    if (
      last &&
      last.selected === isSelected &&
      last.marks.length === marks.length &&
      last.marks.every((mark, i) => mark === marks[i])
    ) {
      last.text += char;
    } else {
      out.push({ text: char, marks, selected: isSelected });
    }
  });

  return out;
}
