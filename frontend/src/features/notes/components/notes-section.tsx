import { TrashIcon } from '@phosphor-icons/react'
import { useQuery } from '@tanstack/react-query'
import { cn } from 'cn'
import { useState } from 'react'
import { toast } from 'sonner'

import { errorMessage } from '@/api/client'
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
import { Skeleton } from '@/components/ui/skeleton'
import { formatDateTime, pluralize } from '@/lib/format'

import { notesQuery, useDeleteNote } from '../queries'
import { AddNoteForm } from './add-note-form'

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
          <div
            role="status"
            className="delayed-appear flex flex-col gap-4"
            aria-busy="true"
            aria-label="Loading notes"
          >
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
          // An ordered list: the notes are a timeline, newest first. The rail
          // and its markers are drawn with borders, so they need no images.
          <ol className="ml-1.5 border-l">
            {query.data.map((note) => (
              <NoteItem key={note.id} note={note} onDelete={() => setNoteToDelete(note)} />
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

/** Notes longer than this many characters start collapsed. */
const COLLAPSE_AFTER = 360

function NoteItem({ note, onDelete }: { note: NoteRead; onDelete: () => void }) {
  const isLong = note.content.length > COLLAPSE_AFTER
  const [expanded, setExpanded] = useState(false)
  const when = formatDateTime(note.timestamp)

  return (
    <li className="group relative pb-5 pl-5 last:pb-0">
      <span
        aria-hidden="true"
        className="absolute top-1.5 -left-[4.5px] size-2 rounded-full bg-muted-foreground/60 ring-4 ring-card"
      />
      <div className="flex items-start justify-between gap-3">
        <time
          dateTime={note.timestamp}
          className="tabular text-sm font-semibold text-muted-foreground"
        >
          {when}
        </time>
        {/* Revealed on hover or focus, like the copy buttons. */}
        <Button
          variant="ghost"
          size="icon"
          className="-mt-2 -mr-2 text-muted-foreground transition-opacity hover:text-destructive focus-visible:opacity-100 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100"
          aria-label={`Delete the note from ${when}`}
          onClick={onDelete}
        >
          <TrashIcon />
        </Button>
      </div>
      <p
        className={cn(
          'mt-0.5 max-w-prose leading-relaxed wrap-anywhere whitespace-pre-wrap',
          isLong && !expanded && 'line-clamp-4',
        )}
      >
        {note.content}
      </p>
      {isLong && (
        <Button
          variant="link"
          size="xs"
          className="mt-1 h-auto p-0"
          aria-expanded={expanded}
          onClick={() => setExpanded((current) => !current)}
        >
          {expanded ? 'Show less' : 'Show more'}
        </Button>
      )}
    </li>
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
      onSuccess: (outcome) => {
        if (outcome === 'deleted') toast.success('Note deleted')
        else toast.info('The note was already deleted.')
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
