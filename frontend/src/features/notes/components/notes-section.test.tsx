import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import type { NoteRead } from '@/api/schema'
import { apiError, json, mockApi } from '@/test/api-mock'
import { patient, stats } from '@/test/fixtures'
import { renderApp } from '@/test/render'

const record = patient()

function note(overrides: Partial<NoteRead> = {}): NoteRead {
  return {
    id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    patient_id: record.id,
    content: 'BP 128/80 today. Continue lisinopril.',
    timestamp: '2026-09-01T15:00:00Z',
    created_at: '2026-09-01T15:00:00Z',
    ...overrides,
  }
}

interface MockOptions {
  /** Answer the delete with 404, as when another person deleted the note first. */
  noteAlreadyDeleted?: boolean
  /** Reject every new note with this error on its time. */
  timestampError?: string
}

/** A tiny in-memory notes API, so add and delete change what the list returns. */
function mockPatientPage(initial: NoteRead[], options: MockOptions = {}) {
  let notes = [...initial]
  let summaries = 0
  const calls = mockApi({
    'GET /patients/stats': () => json(stats),
    [`GET /patients/${record.id}`]: () => json(record),
    [`GET /patients/${record.id}/notes`]: () => json(notes),
    [`GET /patients/${record.id}/summary`]: () => {
      summaries += 1
      return json({
        overview: 'Overview.',
        narrative: `Narrative ${summaries}.`,
        narrative_source: 'template',
        generated_at: '2026-09-01T15:00:00Z',
      })
    },
    [`POST /patients/${record.id}/notes`]: ({ body }) => {
      if (options.timestampError) {
        return apiError(422, 'VALIDATION_ERROR', 'The request has invalid fields.', [
          { field: 'timestamp', message: options.timestampError },
        ])
      }
      const created = note({
        id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
        content: (body as { content: string }).content,
      })
      notes = [created, ...notes]
      return json(created, 201)
    },
    [`DELETE /patients/${record.id}/notes/${note().id}`]: () => {
      notes = notes.filter((item) => item.id !== note().id)
      return options.noteAlreadyDeleted
        ? apiError(404, 'NOTE_NOT_FOUND', 'Note not found.')
        : new Response(null, { status: 204 })
    },
  })
  return calls
}

/** The notes section, once the patient page has rendered it. */
async function notesSection() {
  return within(await screen.findByRole('region', { name: 'Clinical notes' }))
}

describe('clinical notes', () => {
  it('adds a note, shows it, and refreshes the summary', async () => {
    const calls = mockPatientPage([])
    const { user } = renderApp(`/patients/${record.id}`)
    expect(await screen.findByText('Narrative 1.')).toBeInTheDocument()
    expect(await (await notesSection()).findByText(/No notes yet/)).toBeInTheDocument()

    await user.type(screen.getByLabelText('New note'), 'Phone follow-up. Feels well.')
    await user.click(screen.getByRole('button', { name: 'Add note' }))

    expect(
      await (await notesSection()).findByText('Phone follow-up. Feels well.'),
    ).toBeInTheDocument()
    expect(await screen.findByText('Note added')).toBeInTheDocument()
    // The form is ready for the next note.
    expect(screen.getByLabelText('New note')).toHaveValue('')
    // A note changes what the summary says, so the summary is fetched again.
    expect(await screen.findByText('Narrative 2.')).toBeInTheDocument()
    // The time field was not edited, so the server's clock decides the timestamp.
    const sent = calls.find((call) => call.method === 'POST')!.body
    expect(sent).toEqual({ content: 'Phone follow-up. Feels well.' })
  })

  it('refuses an empty note without sending it', async () => {
    const calls = mockPatientPage([])
    const { user } = renderApp(`/patients/${record.id}`)
    await (await notesSection()).findByText(/No notes yet/)

    await user.click(screen.getByRole('button', { name: 'Add note' }))

    expect(await screen.findByText('Write the note before you add it.')).toBeInTheDocument()
    expect(calls.filter((call) => call.method === 'POST')).toHaveLength(0)
  })

  it('deletes a note only after the person confirms', async () => {
    const calls = mockPatientPage([note()])
    const { user } = renderApp(`/patients/${record.id}`)
    expect(
      await (await notesSection()).findByText('BP 128/80 today. Continue lisinopril.'),
    ).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /^Delete the note from/ }))
    const dialog = await screen.findByRole('alertdialog')
    await user.click(within(dialog).getByRole('button', { name: 'Keep note' }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
    expect(calls.filter((call) => call.method === 'DELETE')).toHaveLength(0)

    await user.click(screen.getByRole('button', { name: /^Delete the note from/ }))
    await user.click(
      within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Delete note' }),
    )

    expect(await (await notesSection()).findByText(/No notes yet/)).toBeInTheDocument()
    expect(await screen.findByText('Note deleted')).toBeInTheDocument()
  })

  it('closes the dialog and refreshes when someone else already deleted the note', async () => {
    mockPatientPage([note()], { noteAlreadyDeleted: true })
    const { user } = renderApp(`/patients/${record.id}`)
    await (await notesSection()).findByText('BP 128/80 today. Continue lisinopril.')

    await user.click(screen.getByRole('button', { name: /^Delete the note from/ }))
    await user.click(
      within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Delete note' }),
    )

    expect(await screen.findByText('The note was already deleted.')).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
    expect(await (await notesSection()).findByText(/No notes yet/)).toBeInTheDocument()
  })

  it('shows a server error about the time beside the time field, and keeps the text', async () => {
    mockPatientPage([], { timestampError: 'The note time must be 1900 or later.' })
    const { user } = renderApp(`/patients/${record.id}`)
    await (await notesSection()).findByText(/No notes yet/)

    await user.type(screen.getByLabelText('New note'), 'Phone follow-up.')
    await user.click(screen.getByRole('button', { name: 'Add note' }))

    const time = screen.getByLabelText('Date and time')
    await waitFor(() =>
      expect(time).toHaveAccessibleDescription('The note time must be 1900 or later.'),
    )
    expect(time).toBeInvalid()
    expect(screen.getByLabelText('New note')).toHaveValue('Phone follow-up.')
  })

  it('refuses a note time before 1900 without sending it', async () => {
    const calls = mockPatientPage([])
    const { user } = renderApp(`/patients/${record.id}`)
    await (await notesSection()).findByText(/No notes yet/)
    const time = screen.getByLabelText('Date and time')
    expect(time).toHaveAttribute('min', '1900-01-01T00:00')

    await user.type(screen.getByLabelText('New note'), 'Old chart entry.')
    fireEvent.change(time, { target: { value: '1850-06-01T10:00' } })
    await user.click(screen.getByRole('button', { name: 'Add note' }))

    expect(await screen.findByText('The note time must be 1900 or later.')).toBeInTheDocument()
    expect(calls.filter((call) => call.method === 'POST')).toHaveLength(0)
  })
})
