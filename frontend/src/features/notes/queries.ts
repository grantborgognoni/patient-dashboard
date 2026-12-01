import { queryOptions, useMutation, useQueryClient } from '@tanstack/react-query'

import { api, ApiError, unwrap } from '@/api/client'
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
    mutationFn: async (noteId: string): Promise<'deleted' | 'already-deleted'> => {
      try {
        await unwrap(
          api.DELETE('/patients/{patient_id}/notes/{note_id}', {
            params: { path: { patient_id: patientId, note_id: noteId } },
          }),
        )
        return 'deleted'
      } catch (error) {
        // Someone else deleted it first. The note is gone, which is what was
        // asked for, so this is a success that refreshes the list.
        if (error instanceof ApiError && error.code === 'NOTE_NOT_FOUND') return 'already-deleted'
        throw error
      }
    },
    onSuccess: refresh,
  })
}
