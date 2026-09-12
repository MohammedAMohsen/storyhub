/**
 * Where "home" is, for whoever is asking.
 *
 * A member's home is the root, which is their feed. A visitor's root is the
 * landing page — the front door — and a visitor who is already inside, reading,
 * should not be sent back out through it every time they press Home or the
 * logo. Their feed has its own address, and everything in the shell that means
 * "home" resolves through here so the two can never disagree.
 */
export function feedPath(isAuthenticated: boolean): string {
  return isAuthenticated ? "/" : "/stories";
}

/** True for either address of the feed — the root and the visitor alias. */
export function isFeedPath(pathname: string): boolean {
  return pathname === "/" || pathname === "/stories";
}
