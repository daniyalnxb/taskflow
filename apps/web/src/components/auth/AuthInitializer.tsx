'use client';

import { useEffect } from 'react';
import { apiClient } from '@/lib/api-client';
import { useAuthStore } from '@/stores/auth.store';
import type { ApiResponse, AuthTokenResponse, AuthUser } from '@taskflow/shared';

/**
 * AuthInitializer runs once when the app loads.
 * It attempts to restore the user's session by:
 * 1. Calling /auth/refresh (sends httpOnly cookie automatically)
 * 2. If successful: stores the new access token + user data
 * 3. If failed: user is not logged in, clear state
 *
 * This is how the user stays "logged in" across page refreshes.
 * The access token in memory is gone after refresh, but the
 * httpOnly cookie persists — so we can always get a new access token.
 */
export function AuthInitializer({ children }: { children: React.ReactNode }) {
  const { setAuth, clearAuth, setLoading } = useAuthStore();

  useEffect(() => {
    let mounted = true;

    async function initAuth() {
      try {
        // Try to refresh — cookie is sent automatically
        const refreshRes = await apiClient.post<ApiResponse<RefreshTokenResponse>>(
          '/auth/refresh'
        );
        const { accessToken } = refreshRes.data.data;
        useAuthStore.getState().setAccessToken(accessToken);

        // Get user profile with fresh token
        const meRes = await apiClient.get<ApiResponse<{ user: AuthUser }>>(
          '/auth/me'
        );

        if (mounted) {
          setAuth(meRes.data.data.user, accessToken);
        }
      } catch {
        // Not logged in — that's fine
        if (mounted) {
          clearAuth();
        }
      }
    }

    initAuth();
    return () => { mounted = false; };
  }, [setAuth, clearAuth, setLoading]);

  return <>{children}</>;
}

// local type for the refresh response shape
interface RefreshTokenResponse {
  accessToken: string;
  expiresIn: number;
}
