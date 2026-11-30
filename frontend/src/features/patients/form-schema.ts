import { z } from 'zod'

import {
  bloodTypeValues,
  patientStatusValues,
  type PatientRead,
  type PatientUpdate,
} from '@/api/schema'
import { todayIsoDate } from '@/lib/format'

/**
 * Client-side validation for the patient form.
 *
 * These rules mirror the server's so the person gets an answer as they type.
 * The server stays the authority: it validates again, and any error it returns
 * is shown on the same field. `toPayload` is typed against the generated API
 * type, so a field the backend adds or renames fails the build here.
 */

const EARLIEST_BIRTH_YEAR = 1900

const optionalText = (max: number) =>
  z.string().trim().max(max, `Enter ${max} characters or fewer.`)

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Enter a valid date.')

export const patientFormSchema = z
  .object({
    first_name: z
      .string()
      .trim()
      .min(1, 'Enter a first name.')
      .max(100, 'Enter 100 characters or fewer.'),
    last_name: z
      .string()
      .trim()
      .min(1, 'Enter a last name.')
      .max(100, 'Enter 100 characters or fewer.'),
    date_of_birth: z
      .string()
      .min(1, 'Enter a date of birth.')
      .pipe(isoDate)
      .refine((value) => value <= todayIsoDate(), "Date of birth can't be in the future.")
      .refine(
        (value) => Number(value.slice(0, 4)) >= EARLIEST_BIRTH_YEAR,
        `Date of birth must be ${EARLIEST_BIRTH_YEAR} or later.`,
      ),

    email: z.union([z.literal(''), z.email('Enter a valid email address.')]),
    phone: optionalText(32).refine((value) => {
      if (value === '') return true
      const digits = value.replace(/\D/g, '')
      return /^\+?[\d\s().-]+$/.test(value) && digits.length >= 7 && digits.length <= 15
    }, 'Enter a valid phone number, such as (555) 010-1234.'),
    address_line1: optionalText(200),
    address_line2: optionalText(200),
    city: optionalText(100),
    state: optionalText(100),
    postal_code: optionalText(20),

    blood_type: z.union([z.literal(''), z.enum(bloodTypeValues)]),
    status: z.enum(patientStatusValues),
    allergies: z.array(z.string()).max(50, 'Enter 50 entries or fewer.'),
    conditions: z.array(z.string()).max(50, 'Enter 50 entries or fewer.'),
    last_visit: z.union([
      z.literal(''),
      isoDate.refine((value) => value <= todayIsoDate(), "Last visit can't be in the future."),
    ]),
  })
  .refine((values) => !values.last_visit || values.last_visit >= values.date_of_birth, {
    path: ['last_visit'],
    message: "Last visit can't be before the date of birth.",
  })

export type PatientFormValues = z.infer<typeof patientFormSchema>

export const emptyPatientForm: PatientFormValues = {
  first_name: '',
  last_name: '',
  date_of_birth: '',
  email: '',
  phone: '',
  address_line1: '',
  address_line2: '',
  city: '',
  state: '',
  postal_code: '',
  blood_type: '',
  status: 'active',
  allergies: [],
  conditions: [],
  last_visit: '',
}

export function toFormValues(patient: PatientRead): PatientFormValues {
  return {
    first_name: patient.first_name,
    last_name: patient.last_name,
    date_of_birth: patient.date_of_birth,
    email: patient.email ?? '',
    phone: patient.phone ?? '',
    address_line1: patient.address_line1 ?? '',
    address_line2: patient.address_line2 ?? '',
    city: patient.city ?? '',
    state: patient.state ?? '',
    postal_code: patient.postal_code ?? '',
    blood_type: patient.blood_type ?? '',
    status: patient.status,
    allergies: patient.allergies,
    conditions: patient.conditions,
    last_visit: patient.last_visit ?? '',
  }
}

/** An empty input is "" in the form and null in the API. */
export function toPayload(values: PatientFormValues): PatientUpdate {
  const orNull = (value: string) => (value === '' ? null : value)
  return {
    first_name: values.first_name,
    last_name: values.last_name,
    date_of_birth: values.date_of_birth,
    email: orNull(values.email),
    phone: orNull(values.phone),
    address_line1: orNull(values.address_line1),
    address_line2: orNull(values.address_line2),
    city: orNull(values.city),
    state: orNull(values.state),
    postal_code: orNull(values.postal_code),
    blood_type: values.blood_type === '' ? null : values.blood_type,
    status: values.status,
    allergies: values.allergies,
    conditions: values.conditions,
    last_visit: orNull(values.last_visit),
  }
}
