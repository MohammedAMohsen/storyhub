export function mediaUrl(path?: string | null): string | undefined {
  if (!path) return undefined;
  // Absolute already — including inline `data:` images, which the landing
  // page's demonstrations use for a persona that has no upload.
  if (path.startsWith("http://") || path.startsWith("https://") || path.startsWith("data:")) {
    return path;
  }
  const base = import.meta.env.VITE_API_URL ?? "";
  return `${base}${path.startsWith("/") ? "" : "/"}${path}`;
}
