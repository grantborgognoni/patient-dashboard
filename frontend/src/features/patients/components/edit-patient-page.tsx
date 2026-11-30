import { useNavigate } from '@tanstack/react-router'
import { toast } from 'sonner'

import type { PatientRead } from '@/api/schema'
import { useDocumentTitle } from '@/hooks/use-document-title'
import { formatDate } from '@/lib/format'

import { toFormValues } from '../form-schema'
import { useUpdatePatient } from '../queries'
import { PatientAvatar } from './patient-avatar'
import { PatientForm } from './patient-form'

export function EditPatientPage({ patient }: { patient: PatientRead }) {
  const navigate = useNavigate()
  const updatePatient = useUpdatePatient(patient.id)
  useDocumentTitle(`Edit ${patient.name}`)
  const backToPatient = () =>
    void navigate({ to: '/patients/$patientId', params: { patientId: patient.id } })

  return (
    <div className="flex max-w-3xl flex-col gap-4">
      <h1 className="sr-only">Edit {patient.name}</h1>
      {/* Who is being edited, with two ways to confirm it is the right person. */}
      <div className="flex items-center gap-3">
        <PatientAvatar patient={patient} size="md" />
        <div className="min-w-0">
          <p className="truncate font-semibold">{patient.name}</p>
          <p className="tabular text-sm text-muted-foreground">
            {patient.mrn}, born {formatDate(patient.date_of_birth)}
          </p>
        </div>
      </div>
      <div className="rounded-lg border bg-card p-4 sm:p-6">
        <PatientForm
          defaultValues={toFormValues(patient)}
          submitLabel="Save changes"
          onSubmit={async (payload) => {
            const saved = await updatePatient.mutateAsync(payload)
            toast.success(`${saved.name} saved`)
            return saved
          }}
          onSaved={backToPatient}
          onCancel={backToPatient}
        />
      </div>
    </div>
  )
}
