import { mediaUrl } from "./media";

// Only <img src="/media/…"> — the shape the API stores. Anything absolute was
// authored elsewhere and is left exactly as it is.
const STORED_MEDIA_SRC = /(<img\b[^>]*\bsrc=")(\/media\/[^"]*)(")/gi;

/**
 * Story bodies keep root-relative media paths, because the body is frozen in
 * the database and an absolute URL would break every embedded image the day the
 * site changes domain. The API host is put back at the moment of display, by
 * the same helper every other image in the app goes through.
 */
export function resolveStoryMedia(html: string): string {
  return html.replace(
    STORED_MEDIA_SRC,
    (_match, before: string, path: string, after: string) =>
      `${before}${mediaUrl(path) ?? path}${after}`
  );
}
