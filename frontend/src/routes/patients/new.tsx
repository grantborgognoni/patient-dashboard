import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { toast } from 'sonner'

import { PatientForm } from '@/features/patients/components/patient-form'
import { useCreatePatient } from '@/features/patients/queries'
import { fullName } from '@/lib/format'

export const Route = createFileRoute('/patients/new')({
  component: NewPatientRoute,
})

function NewPatientRoute() {
  const navigate = useNavigate()
  const createPatient = useCreatePatient()

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <h1 className="text-2xl font-bold tracking-tight">Add patient</h1>
      <div className="rounded-lg border bg-card p-4 sm:p-6">
        <PatientForm
          submitLabel="Add patient"
          onSubmit={async (payload) => {
            const patient = await createPatient.mutateAsync(payload)
            toast.success(`${fullName(patient)} added`)
            await navigate({ to: '/patients/$patientId', params: { patientId: patient.id } })
          }}
          onCancel={() => void navigate({ to: '/patients' })}
        />
      </div>
    </div>
  )
}
