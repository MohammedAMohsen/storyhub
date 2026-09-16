/**
 * React 19 hoists <title> and <meta> rendered anywhere in the tree into <head>,
 * so per-route metadata needs no helmet library and no effect.
 */
export function PageMeta({
  title,
  description,
  image,
  noIndex,
}: {
  title?: string;
  description?: string;
  image?: string;
  noIndex?: boolean;
}) {
  // No title means the front door — the visitor page or the feed — and that
  // one carries the tagline, the same as the static <title> in index.html
  // that crawlers without JavaScript read.
  const fullTitle = title ? `${title} · StoryHub` : "StoryHub — Write something that lasts";
  return (
    <>
      <title>{fullTitle}</title>
      <meta property="og:title" content={fullTitle} />
      {description && (
        <>
          <meta name="description" content={description} />
          <meta property="og:description" content={description} />
        </>
      )}
      {image && <meta property="og:image" content={image} />}
      {noIndex && <meta name="robots" content="noindex" />}
    </>
  );
}
