import { createFileRoute } from '@tanstack/react-router'

import { DashboardPage } from '@/features/dashboard/components/dashboard-page'
import { patientStatsQuery } from '@/features/patients/queries'

export const Route = createFileRoute('/')({
  loader: ({ context }) => {
    void context.queryClient.prefetchQuery(patientStatsQuery())
  },
  component: DashboardPage,
})
