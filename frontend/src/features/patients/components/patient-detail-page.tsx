import { PencilSimpleIcon, TrashIcon } from '@phosphor-icons/react'
import { Link, useNavigate } from '@tanstack/react-router'
import { useState } from 'react'
import { toast } from 'sonner'

import { errorMessage } from '@/api/client'
import type { PatientRead } from '@/api/schema'
import { CopyButton } from '@/components/copy-button'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { NotesSection } from '@/features/notes/components/notes-section'
import { SummarySection } from '@/features/summary/components/summary-section'
import { useDocumentTitle } from '@/hooks/use-document-title'
import { buttonLinkClass } from '@/lib/button-link'

import { useDeletePatient } from '../queries'
import { PatientBand } from './patient-band'

export function PatientDetailPage({ patient }: { patient: PatientRead }) {
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  useDocumentTitle(patient.name)

  return (
    <div className="flex flex-col gap-5">
      <PatientBand
        patient={patient}
        actions={
          <>
            <Link
              to="/patients/$patientId/edit"
              params={{ patientId: patient.id }}
              className={buttonLinkClass({ variant: 'outline' })}
            >
              <PencilSimpleIcon aria-hidden="true" />
              Edit
            </Link>
            <Button
              variant="outline"
              className="text-destructive hover:bg-destructive/10 hover:text-destructive"
              onClick={() => setConfirmingDelete(true)}
            >
              <TrashIcon aria-hidden="true" />
              Delete
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-5">
          <SummarySection patientId={patient.id} />
          <NotesSection patientId={patient.id} />
        </div>
        {/* On a phone, how to reach the patient comes before the long sections. */}
        <div className="flex min-w-0 flex-col gap-5 max-lg:order-first">
          <ContactSection patient={patient} />
          <ConditionsSection conditions={patient.conditions} />
        </div>
      </div>

      <DeletePatientDialog
        patient={patient}
        open={confirmingDelete}
        onClose={() => setConfirmingDelete(false)}
      />
    </div>
  )
}

function ConditionsSection({ conditions }: { conditions: string[] }) {
  return (
    <section aria-labelledby="conditions-heading" className="rounded-lg border bg-card p-4 sm:p-5">
      <h2 id="conditions-heading" className="text-base font-bold">
        Conditions
      </h2>
      {conditions.length === 0 ? (
        <p className="mt-3 text-sm text-muted-foreground">None on record</p>
      ) : (
        <ul className="mt-3 flex flex-wrap gap-1.5">
          {conditions.map((condition) => (
            <li key={condition} className="rounded-sm bg-muted px-2 py-1 text-sm wrap-anywhere">
              {condition}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

const contactLinkClass =
  'truncate rounded-sm underline decoration-input underline-offset-4 outline-none transition-colors hover:decoration-foreground focus-visible:ring-2 focus-visible:ring-ring/80'

function ContactSection({ patient }: { patient: PatientRead }) {
  const cityLine = [patient.city, [patient.state, patient.postal_code].filter(Boolean).join(' ')]
    .filter(Boolean)
    .join(', ')
  const addressLines = [patient.address_line1, patient.address_line2, cityLine].filter(Boolean)

  return (
    <section aria-labelledby="contact-heading" className="rounded-lg border bg-card p-4 sm:p-5">
      <h2 id="contact-heading" className="text-base font-bold">
        Contact
      </h2>
      {/* Each row is as tall as a copy button, so labels and values share a baseline. */}
      <dl className="mt-2 grid grid-cols-[4.5rem_minmax(0,1fr)] gap-x-3 text-sm [&>dd]:min-h-8 [&>dt]:flex [&>dt]:h-8 [&>dt]:items-center [&>dt]:text-muted-foreground">
        <dt>Phone</dt>
        <dd className="group tabular flex min-w-0 items-center gap-1">
          {patient.phone ? (
            <>
              <a href={`tel:${patient.phone}`} className={contactLinkClass}>
                {patient.phone}
              </a>
              <CopyButton value={patient.phone} label="phone number" />
            </>
          ) : (
            <span className="text-muted-foreground">Not recorded</span>
          )}
        </dd>
        <dt>Email</dt>
        <dd className="group flex min-w-0 items-center gap-1">
          {patient.email ? (
            <>
              <a
                href={`mailto:${patient.email}`}
                title={patient.email}
                className={contactLinkClass}
              >
                {patient.email}
              </a>
              <CopyButton value={patient.email} label="email" />
            </>
          ) : (
            <span className="text-muted-foreground">Not recorded</span>
          )}
        </dd>
        <dt>Address</dt>
        <dd className="group flex min-w-0 items-start gap-1 py-1.5">
          {addressLines.length > 0 ? (
            <>
              <address className="min-w-0 leading-snug wrap-anywhere not-italic">
                {addressLines.map((line) => (
                  <div key={line}>{line}</div>
                ))}
              </address>
              <CopyButton value={addressLines.join(', ')} label="address" className="-mt-1.5" />
            </>
          ) : (
            <span className="text-muted-foreground">Not recorded</span>
          )}
        </dd>
      </dl>
    </section>
  )
}

interface DeletePatientDialogProps {
  patient: PatientRead
  open: boolean
  onClose: () => void
}

function DeletePatientDialog({ patient, open, onClose }: DeletePatientDialogProps) {
  const navigate = useNavigate()
  const deletePatient = useDeletePatient(patient.id)

  function confirm() {
    deletePatient.mutate(undefined, {
      onSuccess: () => {
        toast.success(`${patient.name} deleted`)
        void navigate({ to: '/patients' })
      },
      onError: (error) => {
        toast.error(`${patient.name} wasn't deleted. ${errorMessage(error)}`)
        onClose()
      },
    })
  }

  return (
    <AlertDialog open={open} onOpenChange={(next) => !next && onClose()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle className="wrap-anywhere">Delete {patient.name}?</AlertDialogTitle>
          <AlertDialogDescription>
            This removes the patient record and every clinical note attached to it. You can't undo
            this.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Keep patient</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            disabled={deletePatient.isPending}
            onClick={confirm}
          >
            {deletePatient.isPending ? 'Deleting…' : 'Delete patient'}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
