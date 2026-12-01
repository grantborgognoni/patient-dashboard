import { useQuery } from '@tanstack/react-query'

import { QueryError } from '@/components/query-error'
import { Skeleton } from '@/components/ui/skeleton'
import { formatDateTime } from '@/lib/format'

import { summaryQuery } from '../queries'

/**
 * The narrative part of the patient's summary.
 *
 * The API also returns an overview sentence with the name, age, blood type and
 * allergies. This page already shows those in the identity band directly above,
 * so only the narrative is shown here.
 */
export function SummarySection({ patientId }: { patientId: string }) {
  const query = useQuery(summaryQuery(patientId))

  return (
    <section aria-labelledby="summary-heading" className="rounded-lg border bg-card p-4 sm:p-5">
      <h2 id="summary-heading" className="text-base font-bold">
        Summary
      </h2>

      {query.isPending && (
        <div
          role="status"
          className="delayed-appear mt-3 flex flex-col gap-2"
          aria-busy="true"
          aria-label="Loading summary"
        >
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-11/12" />
          <Skeleton className="h-4 w-3/4" />
        </div>
      )}

      {query.isError && (
        <div className="mt-3">
          <QueryError
            title="The summary didn't load"
            error={query.error}
            onRetry={() => void query.refetch()}
          />
        </div>
      )}

      {query.isSuccess && (
        <div className="mt-3 flex max-w-prose flex-col gap-3">
          <p className="leading-relaxed wrap-anywhere">{query.data.narrative}</p>
          <p className="text-xs text-muted-foreground">
            {query.data.narrative_source === 'llm'
              ? 'Written by an AI model from the notes below. Check it against the notes before you rely on it.'
              : 'Built from the notes below: the first sentence of each, and the latest note in full.'}{' '}
            Generated {formatDateTime(query.data.generated_at)}.
          </p>
        </div>
      )}
    </section>
  )
}
