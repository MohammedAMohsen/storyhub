import { useAuthStore } from "../store/authStore";

export function useProfileLink() {
  const currentUsername = useAuthStore((s) => s.user?.username);
  return (username: string) => (username === currentUsername ? "/profile" : `/${username}`);
}
