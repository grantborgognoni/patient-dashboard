import { zodResolver } from '@hookform/resolvers/zod'
import { useQuery } from '@tanstack/react-query'
import { Trash2Icon } from 'lucide-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'

import { ApiError, errorMessage } from '@/api/client'
import type { NoteRead } from '@/api/schema'
import { QueryError } from '@/components/query-error'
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
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import { formatDateTime, nowForDateTimeInput, pluralize } from '@/lib/format'

import { notesQuery, useAddNote, useDeleteNote } from '../queries'

const MAX_NOTE_LENGTH = 10_000

const noteFormSchema = z.object({
  content: z
    .string()
    .trim()
    .min(1, 'Write the note before you add it.')
    .max(MAX_NOTE_LENGTH, `Enter ${MAX_NOTE_LENGTH.toLocaleString('en-US')} characters or fewer.`),
  timestamp: z
    .string()
    .min(1, 'Enter the date and time of the note.')
    .refine((value) => !Number.isNaN(new Date(value).getTime()), 'Enter a valid date and time.')
    .refine(
      (value) => new Date(value).getTime() <= Date.now() + 5 * 60_000,
      "The note time can't be in the future.",
    ),
})

type NoteFormValues = z.infer<typeof noteFormSchema>

export function NotesSection({ patientId }: { patientId: string }) {
  const query = useQuery(notesQuery(patientId))
  const [noteToDelete, setNoteToDelete] = useState<NoteRead | null>(null)

  return (
    <section aria-labelledby="notes-heading" className="rounded-lg border bg-card p-4 sm:p-5">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="notes-heading" className="text-base font-bold">
          Clinical notes
        </h2>
        {query.isSuccess && (
          <p className="tabular text-sm text-muted-foreground">
            {pluralize(query.data.length, 'note')}
          </p>
        )}
      </div>

      <AddNoteForm patientId={patientId} />

      <div className="mt-6">
        {query.isPending && (
          <div className="flex flex-col gap-4" aria-busy="true" aria-label="Loading notes">
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-16 w-full" />
          </div>
        )}

        {query.isError && (
          <QueryError
            title="The notes didn't load"
            error={query.error}
            onRetry={() => void query.refetch()}
          />
        )}

        {query.isSuccess && query.data.length === 0 && (
          <p className="text-sm text-muted-foreground">
            No notes yet. The first note you add appears here.
          </p>
        )}

        {query.isSuccess && query.data.length > 0 && (
          // An ordered list: the notes are a timeline, newest first.
          <ol className="flex flex-col">
            {query.data.map((note) => (
              <li
                key={note.id}
                className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-1 border-t py-3 first:border-t-0 first:pt-0 last:pb-0"
              >
                <time
                  dateTime={note.timestamp}
                  className="tabular text-sm font-semibold text-muted-foreground"
                >
                  {formatDateTime(note.timestamp)}
                </time>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  className="row-span-2 text-muted-foreground hover:text-destructive"
                  aria-label={`Delete the note from ${formatDateTime(note.timestamp)}`}
                  onClick={() => setNoteToDelete(note)}
                >
                  <Trash2Icon />
                </Button>
                <p className="max-w-prose leading-relaxed whitespace-pre-wrap">{note.content}</p>
              </li>
            ))}
          </ol>
        )}
      </div>

      <DeleteNoteDialog
        patientId={patientId}
        note={noteToDelete}
        onClose={() => setNoteToDelete(null)}
      />
    </section>
  )
}

function AddNoteForm({ patientId }: { patientId: string }) {
  const addNote = useAddNote(patientId)
  const form = useForm<NoteFormValues>({
    resolver: zodResolver(noteFormSchema),
    defaultValues: { content: '', timestamp: nowForDateTimeInput() },
  })
  const { errors } = form.formState

  async function submit(values: NoteFormValues) {
    try {
      await addNote.mutateAsync({
        content: values.content,
        // The input holds local wall-clock time. Send it as an instant with an offset.
        timestamp: new Date(values.timestamp).toISOString(),
      })
      form.reset({ content: '', timestamp: nowForDateTimeInput() })
      toast.success('Note added')
    } catch (error) {
      const fieldError =
        error instanceof ApiError
          ? error.details.find(
              (detail) => detail.field === 'content' || detail.field === 'timestamp',
            )
          : undefined
      if (fieldError) {
        form.setError(fieldError.field as keyof NoteFormValues, { message: fieldError.message })
      } else {
        // The text stays in the box, so nothing typed is lost.
        form.setError('root', { message: errorMessage(error) })
      }
    }
  }

  return (
    <form
      noValidate
      onSubmit={(event) => {
        form.clearErrors('root')
        void form.handleSubmit(submit)(event)
      }}
      className="mt-3 flex flex-col gap-3"
    >
      <Field data-invalid={Boolean(errors.content)}>
        <FieldLabel htmlFor="note-content">New note</FieldLabel>
        <Textarea
          id="note-content"
          rows={3}
          placeholder="What happened at this visit or call?"
          aria-invalid={Boolean(errors.content) || undefined}
          aria-describedby={errors.content ? 'note-content-error' : undefined}
          {...form.register('content')}
        />
        <FieldError id="note-content-error" errors={[errors.content]} />
      </Field>

      <div className="flex flex-wrap items-end gap-3">
        <Field data-invalid={Boolean(errors.timestamp)} className="w-auto">
          <FieldLabel htmlFor="note-timestamp">Date and time</FieldLabel>
          <Input
            id="note-timestamp"
            type="datetime-local"
            className="w-auto"
            aria-invalid={Boolean(errors.timestamp) || undefined}
            aria-describedby={errors.timestamp ? 'note-timestamp-error' : undefined}
            {...form.register('timestamp')}
          />
          <FieldError id="note-timestamp-error" errors={[errors.timestamp]} />
        </Field>
        <Button type="submit" size="lg" disabled={addNote.isPending}>
          {addNote.isPending ? 'Adding…' : 'Add note'}
        </Button>
      </div>

      {errors.root && (
        <p role="alert" className="text-sm text-destructive">
          The note wasn't added. {errors.root.message}
        </p>
      )}
    </form>
  )
}

interface DeleteNoteDialogProps {
  patientId: string
  note: NoteRead | null
  onClose: () => void
}

function DeleteNoteDialog({ patientId, note, onClose }: DeleteNoteDialogProps) {
  const deleteNote = useDeleteNote(patientId)

  function confirm() {
    if (!note) return
    deleteNote.mutate(note.id, {
      onSuccess: () => {
        toast.success('Note deleted')
        onClose()
      },
      onError: (error) => {
        toast.error(`The note wasn't deleted. ${errorMessage(error)}`)
      },
    })
  }

  return (
    <AlertDialog open={note !== null} onOpenChange={(open) => !open && onClose()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete this note?</AlertDialogTitle>
          <AlertDialogDescription>
            {note && `The note from ${formatDateTime(note.timestamp)} is removed for good. `}
            You can't undo this.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Keep note</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            disabled={deleteNote.isPending}
            onClick={confirm}
          >
            {deleteNote.isPending ? 'Deleting…' : 'Delete note'}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
