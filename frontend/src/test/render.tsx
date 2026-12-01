import { QueryClientProvider } from '@tanstack/react-query'
import { createMemoryHistory, RouterProvider } from '@tanstack/react-router'
import { render } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { Toaster } from '@/components/ui/sonner'
import { createQueryClient } from '@/lib/query-client'
import { createAppRouter } from '@/router'

/**
 * Render the real app at a path, with an in-memory URL.
 *
 * Tests go through the production router, so they cover the URL parsing, the
 * preloading, the data loading and the page together, the way a person meets them.
 */
export function renderApp(path: string) {
  // The production client, so caching and retry rules are the ones users get.
  // Only the wait between retries is removed.
  const queryClient = createQueryClient()
  queryClient.setDefaultOptions({
    ...queryClient.getDefaultOptions(),
    queries: { ...queryClient.getDefaultOptions().queries, retryDelay: 0 },
  })
  const router = createAppRouter(queryClient, createMemoryHistory({ initialEntries: [path] }))

  const view = render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
      <Toaster />
    </QueryClientProvider>,
  )
  return { ...view, router, queryClient, user: userEvent.setup() }
}
