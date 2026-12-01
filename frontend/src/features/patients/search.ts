import { z } from 'zod'

import { patientSortValues, patientStatusValues, sortOrderValues } from '@/api/schema'

/**
 * The patient list's state lives in the URL: ?q=smith&status=critical&page=2.
 * The app writes `status` as a list. A single value typed by hand is read as a
 * list of one.
 *
 * The router validates the URL against this schema. `.catch()` replaces a bad
 * value with its default, so a hand-edited or outdated link still opens the list.
 * The allowed values come from the generated API types, so they can't drift
 * from what the backend accepts.
 */
export const patientSearchDefaults = {
  q: '',
  status: [],
  sort: 'name',
  order: 'asc',
  page: 1,
} satisfies PatientSearch

export const patientSearchSchema = z.object({
  q: z.string().max(100).default(patientSearchDefaults.q).catch(patientSearchDefaults.q),
  status: z
    .preprocess(
      (value) => (typeof value === 'string' ? [value] : value),
      z.array(z.enum(patientStatusValues)),
    )
    .default([])
    .catch([]),
  sort: z.enum(patientSortValues).default('name').catch('name'),
  order: z.enum(sortOrderValues).default('asc').catch('asc'),
  page: z.number().int().min(1).default(1).catch(1),
})

export interface PatientSearch {
  q: string
  status: (typeof patientStatusValues)[number][]
  sort: (typeof patientSortValues)[number]
  order: (typeof sortOrderValues)[number]
  page: number
}
