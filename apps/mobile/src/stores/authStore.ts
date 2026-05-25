import { create } from "zustand";
import { secureStorage } from "@/utils/secureStorage";
import type { UserProfile, AuthTokens } from "@potion/shared";

const TOKEN_KEY = "potion_tokens";

interface AuthState {
  isLoading: boolean;
  isAuthenticated: boolean;
  hasProfile: boolean;
  accessToken: string | null;
  refreshToken: string | null;
  user: UserProfile | null;

  initialize: () => Promise<void>;
  setTokens: (tokens: AuthTokens) => Promise<void>;
  setUser: (user: UserProfile) => void;
  setHasProfile: (v: boolean) => void;
  logout: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set) => ({
  isLoading: true,
  isAuthenticated: false,
  hasProfile: false,
  accessToken: null,
  refreshToken: null,
  user: null,

  initialize: async () => {
    try {
      const raw = await secureStorage.getItem(TOKEN_KEY);
      if (raw) {
        const tokens: AuthTokens = JSON.parse(raw);
        set({
          accessToken: tokens.accessToken,
          refreshToken: tokens.refreshToken,
          isAuthenticated: true,
        });
      }
    } catch {
      // Corrupted storage — treat as logged out
    } finally {
      set({ isLoading: false });
    }
  },

  setTokens: async (tokens) => {
    await secureStorage.setItem(TOKEN_KEY, JSON.stringify(tokens));
    set({
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      isAuthenticated: true,
    });
  },

  setUser: (user) => set({ user }),
  setHasProfile: (v) => set({ hasProfile: v }),

  logout: async () => {
    await secureStorage.deleteItem(TOKEN_KEY);
    set({
      accessToken: null,
      refreshToken: null,
      user: null,
      isAuthenticated: false,
      hasProfile: false,
    });
  },
}));
