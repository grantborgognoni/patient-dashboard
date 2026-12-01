import { useQuery } from '@tanstack/react-query'
import { Fragment, type ReactNode } from 'react'

import { ApiError } from '@/api/client'
import type { PatientRead } from '@/api/schema'
import { NotFound } from '@/components/not-found'
import { QueryError } from '@/components/query-error'
import { Skeleton } from '@/components/ui/skeleton'

import { patientQuery } from '../queries'

interface PatientGateProps {
  patientId: string
  children: (patient: PatientRead) => ReactNode
}

/**
 * Load one patient, and render the page only once the record is here.
 *
 * The patient page and the edit page share the three outcomes that come before
 * that: still loading, no such patient, and a failed request.
 */
export function PatientGate({ patientId, children }: PatientGateProps) {
  const patient = useQuery(patientQuery(patientId))

  // A wrong or deleted ID is a normal outcome, not a failure to retry. It wins
  // over a cached record, because the record no longer exists.
  if (patient.error instanceof ApiError && patient.error.status === 404) {
    return (
      <NotFound
        title="Patient not found"
        message="No patient matches this link. They may have been deleted."
      />
    )
  }

  // Once the record is here, it stays on screen. A background refresh that
  // fails must not replace a form the person is typing in.
  if (patient.data) {
    // Keyed by patient. The router reuses this page from one patient to the
    // next, and nothing typed for one patient may carry over to another.
    return <Fragment key={patient.data.id}>{children(patient.data)}</Fragment>
  }

  if (patient.isPending) {
    return (
      <div
        role="status"
        className="delayed-appear flex flex-col gap-5"
        aria-busy="true"
        aria-label="Loading patient"
      >
        <Skeleton className="h-40 w-full" />
        <Skeleton className="h-40 w-full" />
      </div>
    )
  }

  return (
    <QueryError
      title="The patient didn't load"
      error={patient.error}
      onRetry={() => void patient.refetch()}
    />
  )
}
