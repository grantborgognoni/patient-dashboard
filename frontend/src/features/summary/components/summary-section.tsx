import { useQuery } from '@tanstack/react-query'

import { QueryError } from '@/components/query-error'
import { Skeleton } from '@/components/ui/skeleton'
import { formatDateTime } from '@/lib/format'

import { summaryQuery } from '../queries'

export function SummarySection({ patientId }: { patientId: string }) {
  const query = useQuery(summaryQuery(patientId))

  return (
    <section aria-labelledby="summary-heading" className="rounded-lg border bg-card p-4 sm:p-5">
      <h2 id="summary-heading" className="text-base font-bold">
        Summary
      </h2>

      {query.isPending && (
        <div className="mt-3 flex flex-col gap-2" aria-busy="true" aria-label="Loading summary">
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
        <div className="mt-2 flex max-w-prose flex-col gap-3 leading-relaxed">
          <p>{query.data.overview}</p>
          <p>{query.data.narrative}</p>
          <p className="text-xs text-muted-foreground">
            {query.data.narrative_source === 'llm'
              ? 'The second paragraph was written by an AI model from the notes below. Check it against the notes before relying on it.'
              : 'Built from the patient record and the first sentence of each recent note.'}{' '}
            Generated {formatDateTime(query.data.generated_at)}.
          </p>
        </div>
      )}
    </section>
  )
}
