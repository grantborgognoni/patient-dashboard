import { createFileRoute } from '@tanstack/react-router'

import { notesQuery } from '@/features/notes/queries'
import { PatientDetailPage } from '@/features/patients/components/patient-detail-page'
import { PatientGate } from '@/features/patients/components/patient-gate'
import { patientQuery } from '@/features/patients/queries'

export const Route = createFileRoute('/patients/$patientId/')({
  loader: ({ context, params, preload }) => {
    // Resting the pointer on a link preloads this page's code. The record is
    // patient data, so it is read only when someone opens the page.
    if (preload) return
    void context.queryClient.prefetchQuery(patientQuery(params.patientId))
    void context.queryClient.prefetchQuery(notesQuery(params.patientId))
  },
  component: PatientDetailRoute,
})

function PatientDetailRoute() {
  const { patientId } = Route.useParams()
  return (
    <PatientGate patientId={patientId}>
      {(patient) => <PatientDetailPage patient={patient} />}
    </PatientGate>
  )
}
