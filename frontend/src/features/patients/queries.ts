import { keepPreviousData, queryOptions, useMutation, useQueryClient } from '@tanstack/react-query'

import { api, unwrap } from '@/api/client'
import type { PatientCreate, PatientUpdate } from '@/api/schema'

import type { PatientSearch } from './search'

export const PAGE_SIZE = 20

/**
 * Query keys in one place. They nest, so invalidating `patientKeys.all` refreshes
 * every patient query, and `patientKeys.detail(id)` refreshes one patient along
 * with their notes and summary.
 */
export const patientKeys = {
  all: ['patients'] as const,
  lists: () => [...patientKeys.all, 'list'] as const,
  list: (search: PatientSearch) => [...patientKeys.lists(), search] as const,
  stats: () => [...patientKeys.all, 'stats'] as const,
  details: () => [...patientKeys.all, 'detail'] as const,
  detail: (id: string) => [...patientKeys.details(), id] as const,
  notes: (id: string) => [...patientKeys.detail(id), 'notes'] as const,
  summary: (id: string) => [...patientKeys.detail(id), 'summary'] as const,
}

export function patientListQuery(search: PatientSearch) {
  return queryOptions({
    queryKey: patientKeys.list(search),
    // `signal` cancels the request when the search changes before it finishes,
    // so a slow response for "smi" can't overwrite the result for "smith".
    queryFn: ({ signal }) =>
      unwrap(
        api.GET('/patients', {
          params: {
            query: {
              page: search.page,
              page_size: PAGE_SIZE,
              q: search.q || undefined,
              status: search.status.length > 0 ? search.status : undefined,
              sort: search.sort,
              order: search.order,
            },
          },
          signal,
        }),
      ),
    // Keep the previous page on screen while the next one loads.
    placeholderData: keepPreviousData,
  })
}

export function patientStatsQuery() {
  return queryOptions({
    queryKey: patientKeys.stats(),
    queryFn: ({ signal }) => unwrap(api.GET('/patients/stats', { signal })),
  })
}

export function patientQuery(patientId: string) {
  return queryOptions({
    queryKey: patientKeys.detail(patientId),
    queryFn: ({ signal }) =>
      unwrap(
        api.GET('/patients/{patient_id}', { params: { path: { patient_id: patientId } }, signal }),
      ),
  })
}

export function useCreatePatient() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (body: PatientCreate) => unwrap(api.POST('/patients', { body })),
    onSuccess: (patient) => {
      queryClient.setQueryData(patientKeys.detail(patient.id), patient)
      void queryClient.invalidateQueries({ queryKey: patientKeys.lists() })
      void queryClient.invalidateQueries({ queryKey: patientKeys.stats() })
    },
  })
}

export function useUpdatePatient(patientId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (body: PatientUpdate) =>
      unwrap(
        api.PUT('/patients/{patient_id}', { params: { path: { patient_id: patientId } }, body }),
      ),
    onSuccess: (patient) => {
      queryClient.setQueryData(patientKeys.detail(patientId), patient)
      void queryClient.invalidateQueries({ queryKey: patientKeys.lists() })
      void queryClient.invalidateQueries({ queryKey: patientKeys.stats() })
      // The summary repeats the profile, so it is stale after an edit.
      void queryClient.invalidateQueries({ queryKey: patientKeys.summary(patientId) })
    },
  })
}

export function useDeletePatient(patientId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () =>
      unwrap(api.DELETE('/patients/{patient_id}', { params: { path: { patient_id: patientId } } })),
    onSuccess: () => {
      queryClient.removeQueries({ queryKey: patientKeys.detail(patientId) })
      void queryClient.invalidateQueries({ queryKey: patientKeys.lists() })
      void queryClient.invalidateQueries({ queryKey: patientKeys.stats() })
    },
  })
}
