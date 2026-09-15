export type StoryVisibility = "Public" | "Followers";

export interface Story {
  slug: string;
  username: string;
  full_name: string;
  avatar: string;
  is_verified: boolean;
  title: string;
  content: string;
  category: string | null;
  /** The category's URL key — what a filter link carries. */
  category_slug: string | null;
  tags: string[];
  cover: string | null;
  status: "Draft" | "Published" | "Archived";
  /** Who may read it once published: everyone, or the author's followers. */
  visibility: StoryVisibility;
  created_at: string;
  updated_at: string;
  comments_count: number;
  likes_count: number;
  is_liked: boolean;
  is_saved: boolean;
  is_following: boolean;
}

export interface Comment {
  id: string;
  username: string;
  full_name: string;
  avatar: string;
  is_verified: boolean;
  content: string;
  created_at: string;
  updated_at: string;
  parent: string | null;
  replies_count: number;
  likes_count: number;
  is_liked: boolean;
}

export interface Category {
  id: number;
  /** The stable key — what URLs and filters carry, in any language. */
  name: string;
  /** The label shown when the interface is Arabic; empty until the admin fills it. */
  name_ar: string;
  slug: string;
}

export interface Notification {
  actor: {
    username: string | null;
    full_name: string | null;
    avatar: string | null;
  };
  verb:
    | "liked_story"
    | "liked_comment"
    | "commented"
    | "replied"
    | "new_follower"
    | "complete_profile"
    | "story_published";
  target:
    | { type: "story"; slug: string; title?: string }
    | { type: "comment"; id: number; content?: string; story_slug?: string; parent?: string | null }
    | null;
  created_at: string;
  is_read: boolean;
}

export interface User {
  id: number;
  first_name: string;
  last_name: string;
  full_name: string;
  username: string;
  email: string;
  date_joined: string;
  avatar?: string | null;
  has_usable_password?: boolean;
}

export interface PublicProfile {
  username: string;
  full_name: string;
  avatar: string | null;
  cover: string | null;
  bio: string | null;
  website: string;
  github: string;
  linkedin: string;
  is_identity_verified: boolean;
  followers_count: number;
  following_count: number;
  is_following: boolean;
  story_count: number;
}

export interface PrivateProfile {
  avatar: string | null;
  cover: string | null;
  bio: string | null;
  birth_date: string | null;
  location: string;
  website: string;
  github: string;
  linkedin: string;
  is_identity_verified: boolean;
  followers_count: number;
  following_count: number;
  story_count: number;
}

export interface FollowUser {
  username: string;
  full_name: string;
  is_verified: boolean;
  avatar: string | null;
  is_following: boolean;
  bio?: string;
  story_count?: number;
  followers_count?: number;
}

export interface PaginatedResponse<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}
