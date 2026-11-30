import { Link, useNavigate } from '@tanstack/react-router'
import { PencilIcon, Trash2Icon } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'

import { errorMessage } from '@/api/client'
import type { PatientRead } from '@/api/schema'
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
import { Button, buttonVariants } from '@/components/ui/button'
import { NotesSection } from '@/features/notes/components/notes-section'
import { SummarySection } from '@/features/summary/components/summary-section'
import { fullName } from '@/lib/format'

import { useDeletePatient } from '../queries'
import { PatientBand } from './patient-band'

export function PatientDetailPage({ patient }: { patient: PatientRead }) {
  const [confirmingDelete, setConfirmingDelete] = useState(false)

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          to="/patients"
          className="rounded-sm text-sm text-muted-foreground underline-offset-4 outline-none hover:text-foreground hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          All patients
        </Link>
        <div className="flex gap-2">
          <Link
            to="/patients/$patientId/edit"
            params={{ patientId: patient.id }}
            className={buttonVariants({ variant: 'outline', size: 'lg', className: 'bg-card' })}
          >
            <PencilIcon aria-hidden="true" />
            Edit
          </Link>
          <Button variant="destructive" size="lg" onClick={() => setConfirmingDelete(true)}>
            <Trash2Icon aria-hidden="true" />
            Delete
          </Button>
        </div>
      </div>

      <PatientBand patient={patient} />

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-5">
          <SummarySection patientId={patient.id} />
          <NotesSection patientId={patient.id} />
        </div>
        <div className="flex flex-col gap-5">
          <ListSection
            title="Conditions"
            items={patient.conditions}
            emptyMessage="None on record"
          />
          <ContactSection patient={patient} />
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

function ListSection({
  title,
  items,
  emptyMessage,
}: {
  title: string
  items: string[]
  emptyMessage: string
}) {
  const headingId = `${title.toLowerCase()}-heading`
  return (
    <section aria-labelledby={headingId} className="rounded-lg border bg-card p-4 sm:p-5">
      <h2 id={headingId} className="text-base font-bold">
        {title}
      </h2>
      {items.length === 0 ? (
        <p className="mt-2 text-sm text-muted-foreground">{emptyMessage}</p>
      ) : (
        <ul className="mt-2 flex flex-col gap-1 text-sm">
          {items.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      )}
    </section>
  )
}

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
      <dl className="mt-2 flex flex-col gap-3 text-sm">
        <div>
          <dt className="text-xs text-muted-foreground">Phone</dt>
          <dd className="tabular">
            {patient.phone ? (
              <a href={`tel:${patient.phone}`} className="underline-offset-4 hover:underline">
                {patient.phone}
              </a>
            ) : (
              <span className="text-muted-foreground">Not recorded</span>
            )}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">Email</dt>
          <dd className="break-words">
            {patient.email ? (
              <a href={`mailto:${patient.email}`} className="underline-offset-4 hover:underline">
                {patient.email}
              </a>
            ) : (
              <span className="text-muted-foreground">Not recorded</span>
            )}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">Address</dt>
          <dd>
            {addressLines.length > 0 ? (
              addressLines.map((line) => <div key={line}>{line}</div>)
            ) : (
              <span className="text-muted-foreground">Not recorded</span>
            )}
          </dd>
        </div>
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
        toast.success(`${fullName(patient)} deleted`)
        void navigate({ to: '/patients' })
      },
      onError: (error) => {
        toast.error(`${fullName(patient)} wasn't deleted. ${errorMessage(error)}`)
        onClose()
      },
    })
  }

  return (
    <AlertDialog open={open} onOpenChange={(next) => !next && onClose()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete {fullName(patient)}?</AlertDialogTitle>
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
