import { QueryClient } from '@tanstack/react-query'

import { ApiError } from '@/api/client'

export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        // Retry only what a retry can fix. A 404 or a 422 gives the same answer again.
        retry: (failureCount, error) =>
          error instanceof ApiError && error.isRetryable && failureCount < 2,
      },
      // A write is never retried automatically. Creating a note twice is worse
      // than asking the person to press the button again.
      mutations: { retry: false },
    },
  })
}
