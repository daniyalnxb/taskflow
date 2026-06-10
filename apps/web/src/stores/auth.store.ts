import { create } from 'zustand';
import type { AuthUser } from '@taskflow/shared';

interface AuthState {
  user: AuthUser | null;
  accessToken: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;

  // Actions
  setAuth: (user: AuthUser, accessToken: string) => void;
  setAccessToken: (token: string) => void;
  clearAuth: () => void;
  setLoading: (loading: boolean) => void;
}

/**
 * Why Zustand instead of React Context for auth state?
 *
 * React Context re-renders every component that consumes it
 * when ANY value changes. For auth state read by many components,
 * this causes unnecessary re-renders.
 *
 * Zustand uses subscriptions — a component only re-renders when
 * the specific slice of state it subscribes to changes.
 *
 * Also: Zustand state is accessible OUTSIDE React components,
 * which we need in the Axios interceptor.
 */
export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  accessToken: null,
  isAuthenticated: false,
  isLoading: true, // Start true — we check for existing session on mount

  setAuth: (user, accessToken) =>
    set({
      user,
      accessToken,
      isAuthenticated: true,
      isLoading: false,
    }),

  setAccessToken: (token) =>
    set({ accessToken: token }),

  clearAuth: () =>
    set({
      user: null,
      accessToken: null,
      isAuthenticated: false,
      isLoading: false,
    }),

  setLoading: (loading) => set({ isLoading: loading }),
}));

// Selector for use outside React (e.g., in Axios interceptor)
export const getAccessToken = () => useAuthStore.getState().accessToken;
