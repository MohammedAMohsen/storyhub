/**
 * A typing engine that is trying to be a person, not a teleprinter.
 *
 * The usual "typewriter effect" fails for one reason: it emits a character
 * every N milliseconds. Nothing alive does that. What a reader actually
 * recognises as a human hand is the *irregularity* — bursts where the fingers
 * run ahead, stalls before a word that has to be chosen, a wrong letter that
 * is not noticed until two letters later, and deletions that start slowly
 * (one deliberate backspace) and then accelerate (the key held down).
 *
 * So the model here has four independent sources of variation:
 *
 *   1. Per-keystroke jitter          — no two intervals are equal.
 *   2. Structural delay              — spaces and punctuation cost more.
 *   3. Bursts                        — occasional runs of fast, confident keys.
 *   4. Hesitations                   — occasional stalls mid-word.
 *
 * And revision happens at three *depths*, which is what stops the performance
 * from feeling like one repeated trick:
 *
 *   letter  — `unwrite`  : second thoughts about a couple of characters
 *   word    — `unword`   : that word was wrong
 *   line    — `unwriteAll`: scrap it and start again
 */

export type Move =
  | { kind: "write"; text: string }
  | { kind: "unwrite"; count: number }
  | { kind: "unword" }
  | { kind: "unwriteAll" }
  | { kind: "dwell"; ms: number }
  /** Fires a side effect at a point in the performance — used to reveal the
      subtitle and buttons partway through rather than at the end. */
  | { kind: "cue"; name: string };

/* ── timing constants ─────────────────────────────────────────────────────
   Every one of these is a millisecond figure chosen by feel and then checked
   against a real recording of someone typing a sentence they are composing
   (not copying — composing is slower and far less even). */

const KEY_MIN = 44;
const KEY_MAX = 128;

/** A space is a word boundary, and the hand pauses at one. */
const SPACE_EXTRA_MIN = 60;
const SPACE_EXTRA_MAX = 170;

/** After a full stop the pause is much longer — a thought has just ended. */
const SENTENCE_END = /[.!?،؛؟]/;
const PUNCT_EXTRA_MIN = 190;
const PUNCT_EXTRA_MAX = 430;

/** Bursts: the fingers run. Roughly one run every twenty keys. */
const BURST_CHANCE = 0.05;
const BURST_LENGTH_MIN = 3;
const BURST_LENGTH_MAX = 7;
const BURST_KEY_MIN = 26;
const BURST_KEY_MAX = 52;

/** Hesitations: the hand stops over the keyboard. */
const HESITATE_CHANCE = 0.06;
const HESITATE_MIN = 150;
const HESITATE_MAX = 460;

/** Deleting: one deliberate backspace, then the key is held and it runs away. */
const DELETE_FIRST_MIN = 130;
const DELETE_FIRST_MAX = 250;
const DELETE_FLOOR = 24;
const DELETE_DECAY = 15;

/** Scrapping a whole line is a decision, and a decision takes a moment. */
const SCRAP_PAUSE_MIN = 420;
const SCRAP_PAUSE_MAX = 780;

function between(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

/**
 * Grapheme clusters, not code units. Arabic carries combining marks — the
 * tanween in "شيئًا" is its own code point — and deleting by code unit would
 * strip the mark on one frame and the letter on the next, which looks like a
 * rendering bug rather than a backspace. `Intl.Segmenter` is the correct tool
 * and is everywhere now; the split fallback keeps very old engines running.
 */
const segmenter =
  typeof Intl !== "undefined" && "Segmenter" in Intl
    ? new Intl.Segmenter(undefined, { granularity: "grapheme" })
    : null;

export function graphemes(value: string): string[] {
  if (!segmenter) return Array.from(value);
  return Array.from(segmenter.segment(value), (entry) => entry.segment);
}

interface RunOptions {
  moves: Move[];
  /** Called with the full text after every single change. */
  onText: (text: string) => void;
  /** Called when a `cue` move is reached. */
  onCue?: (name: string) => void;
  /** Checked before every step; returning false abandons the performance. */
  isLive: () => boolean;
  /** Start again from the first move after the last one, for as long as the
      performance is live. The script is expected to end on an empty line. */
  loop?: boolean;
  /** Scales every wait. 1 is the hero's pace; 0.8 is a fifth quicker. Applied
      to the whole model at once, so the *shape* of the rhythm — the bursts,
      the stalls, the accelerating backspace — is exactly preserved. */
  tempo?: number;
}

/**
 * Runs a performance. Returns a promise that settles when it finishes or is
 * abandoned. Nothing here touches the DOM — the caller owns rendering, which
 * is what lets the same engine drive a React node and a test.
 */
export async function perform({
  moves,
  onText,
  onCue,
  isLive,
  loop = false,
  tempo = 1,
}: RunOptions): Promise<void> {
  let text = "";
  // Burst state lives across keystrokes, which is the whole point of a burst.
  let burstLeft = 0;

  const sleep = (ms: number) =>
    new Promise<void>((resolve) => {
      setTimeout(resolve, ms * tempo);
    });

  function emit() {
    onText(text);
  }

  function keyDelay(char: string, previous: string): number {
    if (burstLeft > 0) {
      burstLeft -= 1;
      return between(BURST_KEY_MIN, BURST_KEY_MAX);
    }

    let delay = between(KEY_MIN, KEY_MAX);
    if (char === " ") delay += between(SPACE_EXTRA_MIN, SPACE_EXTRA_MAX);
    if (SENTENCE_END.test(previous)) delay += between(PUNCT_EXTRA_MIN, PUNCT_EXTRA_MAX);
    if (Math.random() < HESITATE_CHANCE) delay += between(HESITATE_MIN, HESITATE_MAX);
    if (Math.random() < BURST_CHANCE) {
      burstLeft = Math.round(between(BURST_LENGTH_MIN, BURST_LENGTH_MAX));
    }
    return delay;
  }

  async function write(value: string) {
    for (const char of graphemes(value)) {
      if (!isLive()) return;
      const previous = text.slice(-1);
      text += char;
      emit();
      await sleep(keyDelay(char, previous));
    }
  }

  async function unwrite(count: number) {
    const parts = graphemes(text);
    const steps = Math.min(count, parts.length);
    for (let index = 0; index < steps; index += 1) {
      if (!isLive()) return;
      parts.pop();
      text = parts.join("");
      emit();
      // The first backspace is a decision; the rest are a held key.
      const delay =
        index === 0
          ? between(DELETE_FIRST_MIN, DELETE_FIRST_MAX)
          : Math.max(DELETE_FLOOR, DELETE_FIRST_MIN - index * DELETE_DECAY);
      await sleep(delay);
    }
  }

  /**
   * Back to — but not through — the space before the last word.
   *
   * Trailing spaces are taken first. After one word has been deleted the line
   * ends in the space that preceded it, and a second deletion that stopped at
   * that space would delete nothing at all — which is exactly what happened
   * to episode three before the virtual-clock check caught it.
   */
  function lastWordLength(): number {
    const parts = graphemes(text);
    let index = parts.length - 1;
    let count = 0;
    while (index >= 0 && parts[index] === " ") {
      count += 1;
      index -= 1;
    }
    while (index >= 0 && parts[index] !== " ") {
      count += 1;
      index -= 1;
    }
    return count;
  }

  do {
    for (const move of moves) {
      if (!isLive()) return;

      switch (move.kind) {
        case "write":
          await write(move.text);
          break;
        case "unwrite":
          await unwrite(move.count);
          break;
        case "unword":
          await unwrite(lastWordLength());
          break;
        case "unwriteAll":
          await sleep(between(SCRAP_PAUSE_MIN, SCRAP_PAUSE_MAX));
          if (!isLive()) return;
          await unwrite(graphemes(text).length);
          break;
        case "dwell":
          await sleep(move.ms);
          break;
        case "cue":
          onCue?.(move.name);
          break;
      }
    }
  } while (loop && isLive());
}

/** The words the performance is built from. Translated, so a script cannot
    assume Latin letters or a particular typo. */
export interface TypingScript {
  /** The stem every attempt is built on — ends with a space. */
  opening: string;
  /** The first attempt, split so a plausible typo can be made inside it. */
  firstHead: string;
  /** The wrong letters, typed and then noticed. */
  firstSlip: string;
  /** What the word should have been, from `firstHead` onwards. */
  firstRest: string;
  /** A second attempt at the same word — abandoned differently. */
  second: string;
  /** A complete change of direction, later scrapped. */
  detour: string;
  /** Where the first episode comes to rest. This is the real headline. */
  final: string;

  /** Second episode: the last word is swapped, and the replacement stalls
      halfway through. `stem` ends with a space; `rightHead` + `rightTail`
      is the word that replaces `wrong`. */
  secondStem: string;
  secondWrong: string;
  secondRightHead: string;
  secondRightTail: string;

  /** Third episode: two words are taken back, one at a time, and the sentence
      finishes another way. `wrong` is two words; `right` replaces them. */
  thirdStem: string;
  thirdWrong: string;
  thirdRight: string;
}

export const REVEAL_CUE = "reveal";
/** The writer has stopped to look at the line. The caret should slow down. */
export const REST_CUE = "rest";
/** The writer is working again. */
export const WORK_CUE = "work";

/** A sentence has landed: the caret idles on it for a while, then the line
    is cleared for the next one. */
function landed(ms: number): Move[] {
  return [
    { kind: "cue", name: REST_CUE },
    { kind: "dwell", ms },
    { kind: "cue", name: WORK_CUE },
    { kind: "unwriteAll" },
    { kind: "dwell", ms: 760 },
  ];
}

/**
 * The performance itself: three sentences, three different ways of getting
 * there, and then round again.
 *
 * It is deliberately asymmetric — no two revisions are the same shape or the
 * same depth, and the pauses between them are all different lengths. That
 * asymmetry is the entire illusion; a script with an even rhythm reads as a
 * loading animation no matter how good the timing model underneath it is.
 *
 *   Episode one   — a typo, a swapped word, a half-deleted word, a scrapped
 *                   line, a detour, and finally the headline.
 *   Episode two   — one sentence, one wrong last word, and a replacement that
 *                   stalls in the middle while the writer finds the ending.
 *   Episode three — a sentence that goes two words too far, comes back one
 *                   word at a time, and finishes a different way.
 *
 * Every episode ends on an empty line, so the loop is seamless.
 */
export function buildScript(copy: TypingScript): Move[] {
  return [
    // ── Episode one ───────────────────────────────────────────────────────
    { kind: "dwell", ms: 420 },
    { kind: "write", text: copy.opening },

    // The page stops holding the visitor hostage here — roughly two seconds
    // in. Everything they need in order to act is on screen while the sentence
    // goes on looking for itself behind it. A landing page whose only two
    // buttons wait on an animation loses the visitors who do not wait.
    { kind: "dwell", ms: 260 },
    { kind: "cue", name: REVEAL_CUE },

    // Letter depth: a typo, not caught until it is already on screen.
    { kind: "write", text: copy.firstHead },
    { kind: "write", text: copy.firstSlip },
    { kind: "dwell", ms: 430 },
    { kind: "unwrite", count: graphemes(copy.firstSlip).length },
    { kind: "dwell", ms: 130 },
    { kind: "write", text: copy.firstRest },

    // Word depth: the word was wrong.
    { kind: "dwell", ms: 1050 },
    { kind: "unword" },
    { kind: "dwell", ms: 380 },
    { kind: "write", text: copy.second },

    // Letter depth again, a different shape: it stalls halfway out of the
    // word, thinks, and then takes the rest of it too.
    { kind: "dwell", ms: 760 },
    { kind: "unwrite", count: 2 },
    { kind: "dwell", ms: 540 },
    { kind: "unword" },

    // Line depth: none of this was right.
    { kind: "dwell", ms: 900 },
    { kind: "unwriteAll" },
    { kind: "dwell", ms: 820 },
    { kind: "write", text: copy.detour },

    // Long enough to be read, then scrapped too.
    { kind: "dwell", ms: 1300 },
    { kind: "unwriteAll" },
    { kind: "dwell", ms: 640 },

    // And it lands.
    { kind: "write", text: copy.final },
    ...landed(4200),

    // ── Episode two ───────────────────────────────────────────────────────
    { kind: "write", text: copy.secondStem },
    { kind: "write", text: copy.secondWrong },
    { kind: "dwell", ms: 980 },
    { kind: "unword" },
    { kind: "dwell", ms: 320 },
    { kind: "write", text: copy.secondRightHead },
    // Stops inside the word — the ending has not arrived yet.
    { kind: "dwell", ms: 680 },
    { kind: "write", text: copy.secondRightTail },
    ...landed(3600),

    // ── Episode three ─────────────────────────────────────────────────────
    { kind: "write", text: copy.thirdStem },
    { kind: "write", text: copy.thirdWrong },
    { kind: "dwell", ms: 1100 },
    // Two words back, one at a time: a decision, then a second decision.
    { kind: "unword" },
    { kind: "dwell", ms: 240 },
    { kind: "unword" },
    { kind: "dwell", ms: 720 },
    { kind: "write", text: copy.thirdRight },
    ...landed(3800),
  ];
}
