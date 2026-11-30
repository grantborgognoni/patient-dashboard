import { createFileRoute } from '@tanstack/react-router'

import { EditPatientPage } from '@/features/patients/components/edit-patient-page'
import { PatientGate } from '@/features/patients/components/patient-gate'
import { patientQuery } from '@/features/patients/queries'

export const Route = createFileRoute('/patients/$patientId/edit')({
  loader: ({ context, params }) => {
    void context.queryClient.prefetchQuery(patientQuery(params.patientId))
  },
  component: EditPatientRoute,
})

function EditPatientRoute() {
  const { patientId } = Route.useParams()
  return (
    <PatientGate patientId={patientId}>
      {(patient) => <EditPatientPage patient={patient} />}
    </PatientGate>
  )
}
