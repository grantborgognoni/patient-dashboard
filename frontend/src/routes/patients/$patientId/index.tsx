import { useQuery } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'

import { ApiError } from '@/api/client'
import { NotFound } from '@/components/not-found'
import { QueryError } from '@/components/query-error'
import { Skeleton } from '@/components/ui/skeleton'
import { notesQuery } from '@/features/notes/queries'
import { PatientDetailPage } from '@/features/patients/components/patient-detail-page'
import { patientQuery } from '@/features/patients/queries'

export const Route = createFileRoute('/patients/$patientId/')({
  loader: ({ context, params }) => {
    void context.queryClient.prefetchQuery(patientQuery(params.patientId))
    void context.queryClient.prefetchQuery(notesQuery(params.patientId))
  },
  component: PatientDetailRoute,
})

function PatientDetailRoute() {
  const { patientId } = Route.useParams()
  const patient = useQuery(patientQuery(patientId))

  if (patient.isPending) {
    return (
      <div className="flex flex-col gap-5" aria-busy="true" aria-label="Loading patient">
        <Skeleton className="h-44 w-full" />
        <Skeleton className="h-40 w-full" />
      </div>
    )
  }

  if (patient.isError) {
    // A wrong or deleted ID is a normal outcome, not a failure to retry.
    if (patient.error instanceof ApiError && [404, 422].includes(patient.error.status)) {
      return (
        <NotFound
          title="Patient not found"
          message="No patient has this address. They may have been deleted."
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

  return <PatientDetailPage patient={patient.data} />
}
