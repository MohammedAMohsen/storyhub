/**
 * The person behind the site, in the one place the front end names them.
 *
 * The handle is the owner's real, public account — the footer's "made by"
 * line links to it, and the writer card on the visitor page wears it. It is
 * deliberately not the superuser's login: that account administers the site
 * and never appears in public, so its name is nobody's business. Change this
 * to whatever the owner's account is called on the deployed site.
 *
 * The display name lives in the locale files (`brand.ownerName`), because it
 * is written differently in each language.
 */
export const OWNER_HANDLE = "albasha";

/**
 * Where "contact support" goes: the site's own mailbox. The same address the
 * backend sends from (`EMAIL_USER` in its .env), so a reader who replies to
 * an activation mail and one who presses the help page's button reach the
 * same inbox.
 */
export const SUPPORT_EMAIL = "storyhub.app@gmail.com";
