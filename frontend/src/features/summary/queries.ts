import { queryOptions } from '@tanstack/react-query'

import { api, unwrap } from '@/api/client'
import { patientKeys } from '@/features/patients/queries'

export function summaryQuery(patientId: string) {
  return queryOptions({
    queryKey: patientKeys.summary(patientId),
    queryFn: ({ signal }) =>
      unwrap(
        api.GET('/patients/{patient_id}/summary', {
          params: {
            path: { patient_id: patientId },
            // Dates in the summary text then match the note list beside it.
            query: { tz: Intl.DateTimeFormat().resolvedOptions().timeZone },
          },
          signal,
        }),
      ),
    // A summary can involve a language model call, so don't refetch it on every
    // window focus. Adding or deleting a note invalidates it explicitly.
    staleTime: 5 * 60_000,
    refetchOnWindowFocus: false,
  })
}
