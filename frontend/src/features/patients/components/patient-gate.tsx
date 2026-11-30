import { useQuery } from '@tanstack/react-query'
import type { ReactNode } from 'react'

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

  if (patient.isPending) {
    return (
      <div
        className="delayed-appear flex flex-col gap-5"
        aria-busy="true"
        aria-label="Loading patient"
      >
        <Skeleton className="h-40 w-full" />
        <Skeleton className="h-40 w-full" />
      </div>
    )
  }

  if (patient.isError) {
    // A wrong or deleted ID is a normal outcome, not a failure to retry.
    if (patient.error instanceof ApiError && patient.error.status === 404) {
      return (
        <NotFound
          title="Patient not found"
          message="No patient matches this link. They may have been deleted."
        />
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

  return children(patient.data)
}
