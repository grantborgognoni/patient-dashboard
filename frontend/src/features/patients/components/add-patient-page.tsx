import { useNavigate } from '@tanstack/react-router'
import { toast } from 'sonner'

import { useDocumentTitle } from '@/hooks/use-document-title'

import { useCreatePatient } from '../queries'
import { PatientForm } from './patient-form'

export function AddPatientPage() {
  const navigate = useNavigate()
  const createPatient = useCreatePatient()
  useDocumentTitle('Add patient')

  return (
    <div className="max-w-3xl">
      {/* The header's breadcrumb names this page, so the title is for screen readers only. */}
      <h1 className="sr-only">Add patient</h1>
      <div className="rounded-lg border bg-card p-4 sm:p-6">
        <PatientForm
          submitLabel="Add patient"
          onSubmit={async (payload) => {
            const created = await createPatient.mutateAsync(payload)
            toast.success(`${created.name} added`)
            return created
          }}
          onSaved={(created) =>
            void navigate({ to: '/patients/$patientId', params: { patientId: created.id } })
          }
          onCancel={() => void navigate({ to: '/patients' })}
        />
      </div>
    </div>
  )
}
