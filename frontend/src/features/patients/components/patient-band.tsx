import type { PatientRead } from '@/api/schema'
import { formatDate, fullName } from '@/lib/format'

import { StatusBadge } from './status-badge'

/**
 * The identity strip at the top of a patient's page, modeled on a hospital
 * wristband: who this is, how to confirm it, and what must not be missed.
 * Allergies sit here in the alert color so they stay in view above every
 * section, the way a red allergy band stays on the wrist.
 */
export function PatientBand({ patient }: { patient: PatientRead }) {
  return (
    <section aria-label="Patient identity" className="overflow-hidden rounded-lg border bg-card">
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3 p-4 sm:p-5">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{fullName(patient)}</h1>
          <p className="tabular mt-0.5 text-sm text-muted-foreground">{patient.mrn}</p>
        </div>
        <StatusBadge status={patient.status} className="mt-1" />
      </div>

      <dl className="tabular grid grid-cols-2 gap-px border-t bg-border sm:grid-cols-4">
        <BandCell label="Age" value={String(patient.age)} />
        <BandCell label="Date of birth" value={formatDate(patient.date_of_birth)} />
        <BandCell label="Blood type" value={patient.blood_type ?? 'Unknown'} />
        <BandCell
          label="Last visit"
          value={patient.last_visit ? formatDate(patient.last_visit) : 'Never seen'}
        />
      </dl>

      <div
        className={
          patient.allergies.length > 0
            ? 'border-t border-critical/30 bg-critical-surface px-4 py-2.5 text-critical sm:px-5'
            : 'border-t px-4 py-2.5 text-muted-foreground sm:px-5'
        }
      >
        <span className="text-sm font-semibold">Allergies: </span>
        <span className="text-sm">
          {patient.allergies.length > 0 ? patient.allergies.join(', ') : 'none on record'}
        </span>
      </div>
    </section>
  )
}

function BandCell({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-card px-4 py-2.5 sm:px-5">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="text-sm font-semibold">{value}</dd>
    </div>
  )
}
