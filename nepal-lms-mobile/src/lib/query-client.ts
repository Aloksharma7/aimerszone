import { QueryClient } from '@tanstack/react-query';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: (failureCount, error) => {
        const normalized = error as { retryable?: boolean } | undefined;
        // Don't retry a validation/auth/not-found error — only genuinely
        // transient failures (5xx, network) are retryable per
        // NormalizedApiError.retryable.
        if (normalized && typeof normalized.retryable === 'boolean' && !normalized.retryable) return false;
        return failureCount < 2;
      },
    },
  },
});
