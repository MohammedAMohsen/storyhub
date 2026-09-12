import { resolveStoryMedia } from "@/lib/storyHtml";

/**
 * Renders a story body.
 *
 * The markup is inserted rather than escaped, and that is safe for one reason
 * only: the API sanitises every body against an allow-list *before it is
 * stored*, so nothing but the editor's own handful of tags can ever be in the
 * database. If that guarantee ever moves, this line has to move with it.
 */
export function StoryContent({ content }: { content: string }) {
  return (
    <div
      dir="auto"
      className="prose-story"
      dangerouslySetInnerHTML={{ __html: resolveStoryMedia(content) }}
    />
  );
}
