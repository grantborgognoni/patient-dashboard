import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'

import { ApiError, errorMessage } from '@/api/client'
import { Button } from '@/components/ui/button'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { nowForDateTimeInput } from '@/lib/format'

import { useAddNote } from '../queries'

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

/** Where an unfinished note is kept, per patient, for the rest of the browser session. */
const draftKey = (patientId: string) => `note-draft:${patientId}`

export function AddNoteForm({ patientId }: { patientId: string }) {
  const addNote = useAddNote(patientId)
  const form = useForm<NoteFormValues>({
    resolver: zodResolver(noteFormSchema),
    defaultValues: {
      content: sessionStorage.getItem(draftKey(patientId)) ?? '',
      timestamp: nowForDateTimeInput(),
    },
  })
  const { errors, dirtyFields } = form.formState

  // A half-written note survives a click on another page. It is kept in this
  // tab's session only, so it never outlives the browser session.
  const draft = useWatch({ control: form.control, name: 'content' })
  useEffect(() => {
    if (draft.trim()) sessionStorage.setItem(draftKey(patientId), draft)
    else sessionStorage.removeItem(draftKey(patientId))
  }, [draft, patientId])

  /**
   * The time field starts at "now". A chart can stay open for hours, so until
   * the person edits the field it is brought up to date when they start writing.
   */
  function refreshUntouchedTime() {
    if (!dirtyFields.timestamp) {
      form.resetField('timestamp', { defaultValue: nowForDateTimeInput() })
    }
  }

  async function submit(values: NoteFormValues) {
    try {
      await addNote.mutateAsync({
        content: values.content,
        // An untouched time means "now", and the server's clock decides. An
        // edited time holds local wall-clock time and is sent as an instant.
        timestamp: dirtyFields.timestamp ? new Date(values.timestamp).toISOString() : undefined,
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
          onFocus={refreshUntouchedTime}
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
        <Button type="submit" disabled={addNote.isPending}>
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
