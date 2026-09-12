import { api } from "./api";
import { useAuthStore } from "@/store/authStore";
import type { User } from "@/types";

/**
 * Clears the session locally no matter what the server says. Blacklisting the
 * refresh token is best-effort: if that call fails the token simply expires on
 * its own, and refusing to sign the user out would be the worse outcome.
 */
export async function fullLogout(refreshTokenOverride?: string | null) {
  const refreshToken = refreshTokenOverride ?? useAuthStore.getState().refreshToken;

  if (refreshToken) {
    try {
      await api.post("/auth/users/logout/", { refresh: refreshToken });
    } catch (error) {
      // Deliberately swallowed — but not silently.
       
      console.warn("Could not blacklist the refresh token; signing out locally.", error);
    }
  }

  useAuthStore.getState().logout();
}

/**
 * Signs in with freshly issued tokens.
 *
 * There used to be a second request here, to /api/profile/me/, purely to fetch
 * the avatar — but /auth/users/me/ already returns it, read off the same
 * profile row. The extra round-trip bought nothing, and its failure path was
 * the only way `avatar` could ever be null in the store, which is what made
 * the avatar fall back to something else on some screens and not others.
 */
export async function completeLogin(access: string, refresh: string) {
  const { data: user } = await api.get<User>("/auth/users/me/", {
    headers: { Authorization: `JWT ${access}` },
  });

  useAuthStore.getState().login(access, refresh, user);
}
