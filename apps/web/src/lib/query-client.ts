import { QueryClient } from '@tanstack/react-query';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60 * 1000,      // Data fresh for 1 minute
      retry: 1,                   // Retry failed requests once
      refetchOnWindowFocus: false, // Don't refetch just because user switched tabs
    },
    mutations: {
      retry: 0,
    },
  },
});
