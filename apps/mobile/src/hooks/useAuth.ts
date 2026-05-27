import { useAuthStore } from "@/stores/authStore";
import { api } from "@/services/api";
import { disconnectSocket } from "@/services/socket";

export function useAuth() {
  const store = useAuthStore();

  const logout = async () => {
    const { refreshToken } = useAuthStore.getState();
    if (refreshToken) {
      // Best-effort — don't block UI if request fails
      api.post("/auth/logout", { refreshToken }).catch(() => null);
    }
    disconnectSocket();
    await store.logout();
  };

  return {
    user: store.user,
    isAuthenticated: store.isAuthenticated,
    accessToken: store.accessToken,
    setUser: store.setUser,
    logout,
  };
}
