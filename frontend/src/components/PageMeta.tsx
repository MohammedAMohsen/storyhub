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
  const fullTitle = title ? `${title} · StoryHub` : "StoryHub";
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
