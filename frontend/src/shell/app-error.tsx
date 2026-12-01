import type { ErrorComponentProps } from '@tanstack/react-router'

import { QueryError } from '@/components/query-error'
import { buttonLinkClass } from '@/lib/button-link'

/**
 * Shown in place of the whole app when a page throws while it renders. Without
 * it, a bug in one page leaves a blank screen with no way out.
 */
export function AppError({ error, reset }: ErrorComponentProps) {
  return (
    <main className="mx-auto flex min-h-svh max-w-xl flex-col justify-center gap-3 p-6">
      <QueryError title="This page can't be shown" error={error} onRetry={reset} />
      {/* A plain link, not a router link: the browser reloads the app, which drops whatever state broke. */}
      <a href="/" className={buttonLinkClass({ variant: 'outline' }, 'w-fit')}>
        Go to the dashboard
      </a>
    </main>
  )
}
