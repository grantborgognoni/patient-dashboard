import { createFileRoute, stripSearchParams } from '@tanstack/react-router'
import { useCallback } from 'react'

import { PatientListPage } from '@/features/patients/components/patient-list-page'
import { patientListQuery } from '@/features/patients/queries'
import {
  patientSearchDefaults,
  patientSearchSchema,
  type PatientSearch,
} from '@/features/patients/search'

export const Route = createFileRoute('/patients/')({
  validateSearch: patientSearchSchema,
  // Leave default values out of the URL, so the plain list is just /patients.
  search: { middlewares: [stripSearchParams(patientSearchDefaults)] },
  loaderDeps: ({ search }) => search,
  // Start the request during navigation, without waiting for it. The page
  // renders at once and shows its own loading state.
  loader: ({ context, deps }) => {
    void context.queryClient.prefetchQuery(patientListQuery(deps))
  },
  component: PatientListRoute,
})

function PatientListRoute() {
  const search = Route.useSearch()
  const navigate = Route.useNavigate()

  const onSearchChange = useCallback(
    (changes: Partial<PatientSearch>, options?: { replace?: boolean }) => {
      void navigate({
        search: (previous) => ({ ...previous, ...changes }),
        // Refining a search that is already applied replaces the history entry,
        // so typing does not fill the history. Starting or clearing a search
        // adds an entry, so Back returns to the list as it was.
        replace: options?.replace ?? (Boolean(changes.q) && search.q !== ''),
      })
    },
    [navigate, search.q],
  )

  return <PatientListPage search={search} onSearchChange={onSearchChange} />
}
