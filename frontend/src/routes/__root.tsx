import type { QueryClient } from '@tanstack/react-query'
import { createRootRouteWithContext } from '@tanstack/react-router'

import { NotFound } from '@/components/not-found'
import { AppError } from '@/shell/app-error'
import { AppShell } from '@/shell/app-shell'

export interface RouterContext {
  queryClient: QueryClient
}

export const Route = createRootRouteWithContext<RouterContext>()({
  component: AppShell,
  errorComponent: AppError,
  notFoundComponent: () => <NotFound />,
})
