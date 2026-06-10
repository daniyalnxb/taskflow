import axios, { AxiosError } from 'axios';
import { getAccessToken, useAuthStore } from '@/stores/auth.store';

export const apiClient = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001/api/v1',
  withCredentials: true, // Sends httpOnly cookies automatically
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
});

/**
 * REQUEST INTERCEPTOR
 * Runs before every request leaves the browser.
 * Attaches the access token from the Zustand store to the header.
 */
apiClient.interceptors.request.use((config) => {
  const token = getAccessToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

/**
 * RESPONSE INTERCEPTOR — The Token Refresh Logic
 *
 * This is the most important frontend auth pattern.
 * Here's what happens:
 *
 * 1. A request returns 401 (access token expired)
 * 2. This interceptor catches it BEFORE your component sees it
 * 3. It silently calls /auth/refresh (the httpOnly cookie is sent automatically)
 * 4. Gets a new access token
 * 5. Updates the store
 * 6. RETRIES the original failed request with the new token
 * 7. Your component receives the successful response, never knowing this happened
 *
 * The user's experience: nothing. No logout. No flicker.
 * The refresh happens invisibly in the background.
 *
 * isRefreshing flag: prevents multiple simultaneous refresh calls.
 * If 3 requests fail at once, we only call /refresh once,
 * then replay all 3 with the new token.
 */
let isRefreshing = false;
let failedQueue: Array<{
  resolve: (token: string) => void;
  reject: (error: unknown) => void;
}> = [];

function processQueue(error: unknown, token: string | null) {
  failedQueue.forEach((prom) => {
    if (error) {
      prom.reject(error);
    } else {
      prom.resolve(token!);
    }
  });
  failedQueue = [];
}

apiClient.interceptors.response.use(
  /**
   * SUCCESS HANDLER
   * Any 2xx response passes straight through untouched.
   */
  (response) => response,

  /**
   * ERROR HANDLER
   * Runs for every non-2xx response before it reaches your components.
   *
   * The only case we handle specially is 401 on a NON-auth endpoint,
   * which means an access token expired mid-session. Everything else
   * is passed through so the calling code (mutations, queries) can
   * handle it normally — especially auth endpoints like /auth/login
   * where a 401 simply means wrong credentials.
   */
  async (error: AxiosError) => {
    const originalRequest = error.config as typeof error.config & {
      _retry?: boolean;
    };

    // ── Gate 1: Only handle 401s ───────────────────────────────────────────
    // Any other status (400 validation, 403 forbidden, 500 server error)
    // should go straight back to the mutation/query that made the request.
    if (error.response?.status !== 401) {
      return Promise.reject(error);
    }

    // ── Gate 2: Only retry once ────────────────────────────────────────────
    // _retry is set to true before we attempt the refresh below.
    // If the retried request ALSO gets a 401, we end up here again —
    // this flag prevents infinite recursion.
    if (originalRequest?._retry) {
      return Promise.reject(error);
    }

    // ── Gate 3: Never refresh for auth endpoint failures ──────────────────
    // /auth/login, /auth/register, /auth/refresh returning 401 are
    // EXPECTED errors — wrong password, expired refresh token, etc.
    // They are not "your access token expired mid-session" situations.
    // If we tried to refresh here, /auth/refresh failing would trigger
    // another refresh attempt → infinite loop → page reload.
    const isAuthEndpoint = originalRequest?.url?.includes('/auth/');
    if (isAuthEndpoint) {
      return Promise.reject(error);
    }

    // ── At this point we have a genuine expired session ───────────────────
    // A protected endpoint returned 401. The access token expired while
    // the user was actively using the app. Silently refresh it.

    // ── Gate 4: Deduplicate concurrent refresh calls ──────────────────────
    // If three API calls fire simultaneously and all get 401, we should
    // only call /auth/refresh once — not three times in a race.
    // The first request sets isRefreshing = true and does the refresh.
    // The other two queue up here, then replay once the token arrives.
    if (isRefreshing) {
      return new Promise<string>((resolve, reject) => {
        failedQueue.push({ resolve, reject });
      }).then((newToken) => {
        // Replay this request with the fresh token
        originalRequest!.headers!.Authorization = `Bearer ${newToken}`;
        return apiClient(originalRequest!);
      });
    }

    // ── Perform the token refresh ─────────────────────────────────────────
    originalRequest._retry = true; // Mark so Gate 2 catches any retry loop
    isRefreshing = true;

    try {
      // The httpOnly refresh token cookie is sent automatically by the
      // browser because we set withCredentials: true on the apiClient.
      // We never touch the refresh token in JavaScript — the browser
      // handles it entirely, which is what makes it XSS-resistant.
      const response = await apiClient.post<{
        success: boolean;
        data: { accessToken: string };
      }>('/auth/refresh');

      const newToken = response.data.data.accessToken;

      // Persist the new access token in the Zustand store (in memory).
      // The request interceptor will pick it up for all future requests.
      useAuthStore.getState().setAccessToken(newToken);

      // Unblock all requests that queued up during the refresh.
      // Each one will replay with the new token.
      processQueue(null, newToken);

      // Replay the original request that triggered this whole flow.
      originalRequest!.headers!.Authorization = `Bearer ${newToken}`;
      return apiClient(originalRequest!);
    } catch (refreshError) {
      // The refresh token itself is expired or revoked.
      // The session is genuinely dead — nothing to do but log out.

      // Unblock the queue with an error so queued requests reject cleanly
      // rather than hanging forever.
      processQueue(refreshError, null);

      // Wipe client-side auth state
      useAuthStore.getState().clearAuth();

      // Only redirect if we're not already on an auth page — redirecting
      // to /login while already on /login causes a jarring full reload.
      const onAuthPage =
        window.location.pathname.startsWith('/login') ||
        window.location.pathname.startsWith('/register');

      if (!onAuthPage) {
        window.location.href = '/login';
      }

      return Promise.reject(refreshError);
    } finally {
      // Always release the lock regardless of success or failure,
      // so future token expirations can trigger a fresh refresh attempt.
      isRefreshing = false;
    }
  }
);

export default apiClient;
