import { isAxiosError } from "axios";

/** What the API answers for a followers-only story the reader may not open. */
export interface GateInfo {
  author: {
    username: string;
    full_name: string;
    avatar: string | null;
    is_verified: boolean;
  };
}

/** The 403 the story endpoint sends for a followers-only story, or null. */
export function readGate(error: unknown): GateInfo | null {
  if (!isAxiosError(error) || error.response?.status !== 403) return null;
  const data = error.response.data as { detail?: string; author?: GateInfo["author"] };
  return data?.detail === "followers_only" && data.author ? { author: data.author } : null;
}
