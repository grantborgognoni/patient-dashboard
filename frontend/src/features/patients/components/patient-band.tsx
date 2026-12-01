import { cn } from 'cn'
import type { ReactNode } from 'react'

import type { PatientRead } from '@/api/schema'
import { CopyButton } from '@/components/copy-button'
import { formatDate, formatRelativeDate } from '@/lib/format'

import { PatientAvatar } from './patient-avatar'
import { StatusBadge } from './status-badge'

interface PatientBandProps {
  patient: PatientRead
  /** Buttons that act on this patient, shown at the end of the name row. */
  actions?: ReactNode
}

/**
 * The identity strip at the top of a patient's page, modeled on a hospital
 * wristband: who this is, how to confirm it, and what must not be missed.
 *
 * The allergy cell closes the strip in the alert color, the way a red allergy
 * band sits on the wrist, so it stays in view above every section.
 */
export function PatientBand({ patient, actions }: PatientBandProps) {
  const hasAllergies = patient.allergies.length > 0
  return (
    <section aria-label="Patient identity" className="overflow-hidden rounded-lg border bg-card">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3 p-4 sm:p-5">
        <PatientAvatar patient={patient} size="lg" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            {/* The full name wraps and is never cut off: it is how staff confirm the patient. */}
            <h1 className="min-w-0 text-2xl leading-tight font-bold tracking-tight wrap-anywhere">
              {patient.name}
            </h1>
            <StatusBadge status={patient.status} />
          </div>
          <p className="group tabular mt-0.5 flex items-center gap-1 text-sm whitespace-nowrap">
            {patient.mrn}
            <CopyButton value={patient.mrn} label="record number" />
          </p>
        </div>
        {/* On a phone the buttons take their own row, so they never squeeze the name. */}
        {actions && <div className="flex gap-2 max-sm:basis-full">{actions}</div>}
      </div>

      <dl className="tabular grid grid-cols-2 gap-px border-t bg-border lg:grid-cols-[repeat(4,minmax(0,1fr))_minmax(0,2fr)]">
        <BandCell label="Age">{patient.age}</BandCell>
        <BandCell label="Date of birth">{formatDate(patient.date_of_birth)}</BandCell>
        <BandCell label="Blood type">{patient.blood_type ?? 'Unknown'}</BandCell>
        <BandCell
          label="Last visit"
          detail={
            patient.last_visit ? formatRelativeDate(patient.last_visit).toLowerCase() : undefined
          }
        >
          {patient.last_visit ? formatDate(patient.last_visit) : 'Never seen'}
        </BandCell>
        <BandCell
          label="Allergies"
          className={cn(
            'col-span-2 lg:col-span-1',
            hasAllergies && 'bg-critical-surface text-critical [&>dt]:text-critical',
          )}
        >
          {hasAllergies ? patient.allergies.join(', ') : 'None on record'}
        </BandCell>
      </dl>
    </section>
  )
}

interface BandCellProps {
  label: string
  /** A short qualifier shown after the label, such as "6 days ago". */
  detail?: string
  className?: string
  children: ReactNode
}

function BandCell({ label, detail, className, children }: BandCellProps) {
  return (
    <div className={cn('bg-muted px-4 py-3 sm:px-5', className)}>
      <dt className="text-xs whitespace-nowrap text-muted-foreground">
        {label}
        {detail && <span>, {detail}</span>}
      </dt>
      <dd className="mt-0.5 text-sm font-semibold wrap-anywhere">{children}</dd>
    </div>
  )
}
