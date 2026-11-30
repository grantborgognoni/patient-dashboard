import { useQuery } from '@tanstack/react-query'
import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { toast } from 'sonner'

import { ApiError } from '@/api/client'
import { NotFound } from '@/components/not-found'
import { QueryError } from '@/components/query-error'
import { Skeleton } from '@/components/ui/skeleton'
import { PatientForm } from '@/features/patients/components/patient-form'
import { toFormValues } from '@/features/patients/form-schema'
import { patientQuery, useUpdatePatient } from '@/features/patients/queries'
import { fullName } from '@/lib/format'

export const Route = createFileRoute('/patients/$patientId/edit')({
  loader: ({ context, params }) => {
    void context.queryClient.prefetchQuery(patientQuery(params.patientId))
  },
  component: EditPatientRoute,
})

function EditPatientRoute() {
  const { patientId } = Route.useParams()
  const navigate = useNavigate()
  const patient = useQuery(patientQuery(patientId))
  const updatePatient = useUpdatePatient(patientId)
  const backToPatient = () => navigate({ to: '/patients/$patientId', params: { patientId } })

  if (patient.isPending) return <Skeleton className="mx-auto h-96 w-full max-w-3xl" />
  if (patient.isError) {
    if (patient.error instanceof ApiError && [404, 422].includes(patient.error.status)) {
      return <NotFound title="Patient not found" message="This patient may have been deleted." />
    }
    return (
      <QueryError
        title="The patient didn't load"
        error={patient.error}
        onRetry={() => void patient.refetch()}
      />
    )
  }

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Edit {fullName(patient.data)}</h1>
        <p className="tabular text-sm text-muted-foreground">{patient.data.mrn}</p>
      </div>
      <div className="rounded-lg border bg-card p-4 sm:p-6">
        <PatientForm
          defaultValues={toFormValues(patient.data)}
          submitLabel="Save changes"
          onSubmit={async (payload) => {
            await updatePatient.mutateAsync(payload)
            toast.success('Changes saved')
            await backToPatient()
          }}
          onCancel={() => void backToPatient()}
        />
      </div>
    </div>
  )
}
