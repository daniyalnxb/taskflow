import axios from 'axios';

/**
 * Why a single Axios instance?
 *
 * All requests share base config: URL, headers, timeout.
 * Interceptors (token refresh) are configured once, apply everywhere.
 * Mocking in tests is trivial — mock one instance, not every fetch call.
 */
export const apiClient = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001/api/v1',
  withCredentials: true, // Send cookies (refresh token) with every request
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor: attach access token to every request
apiClient.interceptors.request.use((config) => {
  // We'll implement token storage on Day 2 (auth)
  // For now, the interceptor is wired up but reads from a placeholder
  const token =
    typeof window !== 'undefined'
      ? window.__accessToken // Will set this up on Day 2
      : null;

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
});

// Extend Window interface for the access token (Day 2 will flesh this out)
declare global {
  interface Window {
    __accessToken?: string;
  }
}

export default apiClient;
