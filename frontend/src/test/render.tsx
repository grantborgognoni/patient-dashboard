import { QueryClientProvider } from '@tanstack/react-query'
import { createMemoryHistory, createRouter, RouterProvider } from '@tanstack/react-router'
import { render } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { Toaster } from '@/components/ui/sonner'
import { createQueryClient } from '@/lib/query-client'
import { routeTree } from '@/routeTree.gen'

/**
 * Render the real app at a path, with an in-memory URL.
 *
 * Tests go through the real route tree, so they cover the URL parsing, the
 * data loading and the page together, the way a person meets them.
 */
export function renderApp(path: string) {
  // The production client, so caching and retry rules are the ones users get.
  // Only the wait between retries is removed.
  const queryClient = createQueryClient()
  queryClient.setDefaultOptions({
    ...queryClient.getDefaultOptions(),
    queries: { ...queryClient.getDefaultOptions().queries, retryDelay: 0 },
  })
  const router = createRouter({
    routeTree,
    context: { queryClient },
    history: createMemoryHistory({ initialEntries: [path] }),
  })

  const view = render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
      <Toaster />
    </QueryClientProvider>,
  )
  return { ...view, router, user: userEvent.setup() }
}
