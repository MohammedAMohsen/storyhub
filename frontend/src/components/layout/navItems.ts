import {
  Bookmark,
  BookOpen,
  Compass,
  HelpCircle,
  Home,
  User,
  Users,
  type LucideIcon,
} from "lucide-react";
import { feedPath } from "@/lib/paths";

export interface NavItem {
  to: string;
  icon: LucideIcon;
  labelKey: string;
  /** Hidden from signed-out visitors. */
  private?: boolean;
  /** Also shown in the mobile bottom bar. */
  mobile?: boolean;
  /** Items sharing a group sit together; a hairline divides the groups. */
  group: 1 | 2 | 3;
}

export const NAV_ITEMS: NavItem[] = [
  { to: "/", icon: Home, labelKey: "nav.home", mobile: true, group: 1 },
  { to: "/explore", icon: Compass, labelKey: "nav.explore", mobile: true, group: 1 },
  { to: "/following", icon: Users, labelKey: "nav.following", private: true, group: 2 },
  { to: "/my-stories", icon: BookOpen, labelKey: "nav.myStories", private: true, mobile: true, group: 2 },
  { to: "/saved", icon: Bookmark, labelKey: "nav.saved", private: true, mobile: true, group: 2 },
  { to: "/profile", icon: User, labelKey: "nav.profile", private: true, mobile: true, group: 3 },
  { to: "/help", icon: HelpCircle, labelKey: "nav.help", group: 3 },
];

/**
 * The address an item actually links to. "Home" is written as the root, which
 * is the member's feed; for a visitor the root is the landing page, and Home
 * — like the logo — means the feed, not the front door.
 */
export function navHref(item: NavItem, isAuthenticated: boolean): string {
  return item.to === "/" ? feedPath(isAuthenticated) : item.to;
}
