import { format, formatDistanceToNow } from "date-fns";
import { ar, enUS } from "date-fns/locale";
import i18n from "@/i18n";

// Reading speed is counted in CHARACTERS a minute, not words.
//
// Words looked like the obvious unit and they are the wrong one: word length is
// an accident of orthography. In this project's own six stories the average
// word runs from 3.5 to 6.6 characters — so a word count is already off by a
// third before any speed constant is applied, and long-worded prose is always
// reported as faster to read than it is.
//
// Where the Latin number comes from, so it can be argued with:
//   ~200 words a minute  ×  ~5.7 characters a word (including the space)
//   ≈ 1140 characters a minute.
// The published meta-analytic figure for silent reading of non-fiction is
// nearer 238 wpm, but that is measured on fluent native adults. This is a
// bilingual site where a large share of readers meet each story in their second
// language, so the estimate deliberately sits at the slow end of the band. It
// is a promise to a reader: better to finish early than to be caught out.
//
// The Arabic number is an ESTIMATE, and is marked as one rather than dressed up
// as a citation — there is no equally solid published figure to point at. It is
// a smaller correction than the word-based model needed (~17% rather than 30%),
// because counting characters already absorbs the fact that an Arabic word
// carries more than a Latin one.
const CHARS_PER_MINUTE = { latin: 1140, arabic: 950 };

// An image is not free to read. The first earns twelve seconds and each one
// after it a second less, down to a floor of three — a reader skims a gallery
// far faster than they study an opening photograph.
const FIRST_IMAGE_SECONDS = 12;
const MIN_IMAGE_SECONDS = 3;

const ARABIC_LETTER = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/g;
const ANY_LETTER = /\p{L}/gu;
const IMAGE_TAG = /<img\b/gi;

// A ceiling, so a corrupted body cannot render a number that breaks the card.
const MAX_MINUTES = 999;

function activeLocale() {
  return i18n.resolvedLanguage === "ar" ? ar : enUS;
}

// A block boundary is a word boundary; an inline mark is not. Collapsing both
// to a space is what puts the stray gap in "lit the lamp ." — the link's
// closing tag became a space of its own.
const BLOCK_TAG = /<\/?(?:p|div|h[1-6]|li|ul|ol|blockquote|pre|br|hr|img|figure|figcaption)\b[^>]*>/gi;
const ANY_TAG = /<[^>]*>/g;
const ENTITY = /&(amp|lt|gt|quot|#39|nbsp);/g;
const ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  "#39": "'",
  nbsp: " ",
};

/** The readable text of a story body — for excerpts, word counts and meta tags. */
export function plainText(value: string): string {
  return value
    .replace(BLOCK_TAG, " ")
    .replace(ANY_TAG, "")
    .replace(ENTITY, (_match, name: string) => ENTITIES[name] ?? " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function relativeTime(iso: string): string {
  return formatDistanceToNow(new Date(iso), { addSuffix: true, locale: activeLocale() });
}

/**
 * The same age as a few characters — "20h", "3d", "2w" — for places that
 * have no room for a sentence: a story card's byline on a phone. The unit
 * words are translated ("20 س"), the digits are the interface's own. Under a
 * minute reads "now"; a year and more is counted in years.
 */
export function relativeTimeCompact(iso: string): string {
  const seconds = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  const scale: [number, string][] = [
    [365 * 86400, "years"],
    [30 * 86400, "months"],
    [7 * 86400, "weeks"],
    [86400, "days"],
    [3600, "hours"],
    [60, "minutes"],
  ];
  for (const [size, unit] of scale) {
    if (seconds >= size) return i18n.t(`common.ago.${unit}`, { count: Math.floor(seconds / size) });
  }
  return i18n.t("common.ago.now");
}

export function shortDate(iso: string): string {
  return format(new Date(iso), "d MMM", { locale: activeLocale() });
}

export function fullDate(iso: string): string {
  return format(new Date(iso), "d MMMM yyyy", { locale: activeLocale() });
}

/**
 * How many minutes this story takes to read, never fewer than one.
 *
 * A story that reads in fifteen seconds still says "1 min read" — an estimate
 * this rough is more useful as a steady, familiar unit than as a precise one.
 *
 * The honest caveat: real reading speed varies roughly 175–300 words a minute
 * between people, so a 570-word story is genuinely somewhere between a two- and
 * a three-minute read. No single number is "correct". What this function owes
 * the reader is a defensible choice, stated openly, that errs slow rather than
 * fast — see the constants above.
 */
export function readTimeMinutes(html: string): number {
  if (typeof html !== "string" || html.length === 0) return 1;

  const text = plainText(html);

  // Judged on the story's own script, not the interface language: an Arabic
  // story reads at Arabic speed even when the UI is in English.
  const letters = text.match(ANY_LETTER)?.length ?? 0;
  const arabic = text.match(ARABIC_LETTER)?.length ?? 0;
  const perMinute =
    letters > 0 && arabic / letters > 0.4 ? CHARS_PER_MINUTE.arabic : CHARS_PER_MINUTE.latin;

  let seconds = (text.length / perMinute) * 60;
  const images = html.match(IMAGE_TAG)?.length ?? 0;
  for (let index = 0; index < images; index += 1) {
    seconds += Math.max(MIN_IMAGE_SECONDS, FIRST_IMAGE_SECONDS - index);
  }

  const minutes = Math.round(seconds / 60);
  // The guard: a malformed body must never reach the page as "NaN min read"
  // or as a number long enough to break the card's layout.
  if (!Number.isFinite(minutes)) return 1;
  return Math.min(MAX_MINUTES, Math.max(1, minutes));
}

const EXCERPT_MAX_CHARS = 170;

export function excerpt(content: string, maxChars = EXCERPT_MAX_CHARS): string {
  const text = plainText(content);
  if (text.length <= maxChars) return text;
  const cut = text.slice(0, maxChars);
  const lastSpace = cut.lastIndexOf(" ");
  return `${cut.slice(0, lastSpace > 0 ? lastSpace : maxChars)}…`;
}

/**
 * True when `excerpt` had to cut something off — which is exactly when a card
 * has more to offer than it is showing, and the only time a "read more" is
 * honest. A story short enough to fit gets no button.
 */
export function hasMoreThanExcerpt(content: string, maxChars = EXCERPT_MAX_CHARS): boolean {
  return plainText(content).length > maxChars;
}
