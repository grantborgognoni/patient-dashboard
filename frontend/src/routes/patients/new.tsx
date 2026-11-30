import { createFileRoute } from '@tanstack/react-router'

import { AddPatientPage } from '@/features/patients/components/add-patient-page'

export const Route = createFileRoute('/patients/new')({
  component: AddPatientPage,
})
