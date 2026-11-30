import { queryOptions, useMutation, useQueryClient } from '@tanstack/react-query'

import { api, unwrap } from '@/api/client'
import type { NoteCreate } from '@/api/schema'
import { patientKeys } from '@/features/patients/queries'

export function notesQuery(patientId: string) {
  return queryOptions({
    queryKey: patientKeys.notes(patientId),
    queryFn: ({ signal }) =>
      unwrap(
        api.GET('/patients/{patient_id}/notes', {
          params: { path: { patient_id: patientId } },
          signal,
        }),
      ),
  })
}

/** A note changes what the summary says, so both writes refresh both queries. */
function useRefreshNotes(patientId: string) {
  const queryClient = useQueryClient()
  return () => {
    void queryClient.invalidateQueries({ queryKey: patientKeys.notes(patientId) })
    void queryClient.invalidateQueries({ queryKey: patientKeys.summary(patientId) })
  }
}

export function useAddNote(patientId: string) {
  const refresh = useRefreshNotes(patientId)
  return useMutation({
    mutationFn: (body: NoteCreate) =>
      unwrap(
        api.POST('/patients/{patient_id}/notes', {
          params: { path: { patient_id: patientId } },
          body,
        }),
      ),
    onSuccess: refresh,
  })
}

export function useDeleteNote(patientId: string) {
  const refresh = useRefreshNotes(patientId)
  return useMutation({
    mutationFn: (noteId: string) =>
      unwrap(
        api.DELETE('/patients/{patient_id}/notes/{note_id}', {
          params: { path: { patient_id: patientId, note_id: noteId } },
        }),
      ),
    onSuccess: refresh,
  })
}
