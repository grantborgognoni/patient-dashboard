import { act, screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import type { PatientRead } from '@/api/schema'
import { apiError, json, mockApi } from '@/test/api-mock'
import { page, patient, stats } from '@/test/fixtures'
import { renderApp } from '@/test/render'

const maria = patient()
const john = patient({
  id: '22222222-2222-4222-8222-222222222222',
  mrn: 'MRN-100002',
  first_name: 'John',
  last_name: 'Smith',
  name: 'John Smith',
})

/** One patient's page: the record, no notes, and a summary. */
function recordHandlers(record: PatientRead) {
  return {
    [`GET /patients/${record.id}`]: () => json(record),
    [`GET /patients/${record.id}/notes`]: () => json([]),
    [`GET /patients/${record.id}/summary`]: () =>
      json({
        overview: 'Overview.',
        narrative: 'Narrative.',
        narrative_source: 'template',
        generated_at: '2026-09-01T15:00:00Z',
      }),
  }
}

describe('patient page', () => {
  it('starts each patient with an empty note box, even when the page stays mounted', async () => {
    const calls = mockApi({
      'GET /patients/stats': () => json(stats),
      ...recordHandlers(maria),
      ...recordHandlers(john),
    })
    const { user, router } = renderApp(`/patients/${john.id}`)
    await screen.findByRole('heading', { name: 'John Smith' })
    // John's record is cached now, so returning to it shows no loading state.
    await act(() =>
      router.navigate({ to: '/patients/$patientId', params: { patientId: maria.id } }),
    )
    await screen.findByRole('heading', { name: 'Maria Alvarez' })

    await user.type(screen.getByLabelText('New note'), 'Maria reports chest pain.')
    await act(() => router.navigate({ to: '/patients/$patientId', params: { patientId: john.id } }))

    await screen.findByRole('heading', { name: 'John Smith' })
    // A note written for Maria must never be one click from John's record.
    expect(screen.getByLabelText('New note')).toHaveValue('')
    expect(calls.filter((call) => call.method === 'POST')).toHaveLength(0)
  })

  it('deletes the patient after a confirmation and returns to the list', async () => {
    const calls = mockApi({
      'GET /patients/stats': () => json(stats),
      'GET /patients': () => json(page([])),
      ...recordHandlers(maria),
      [`DELETE /patients/${maria.id}`]: () => new Response(null, { status: 204 }),
    })
    const { user, router } = renderApp(`/patients/${maria.id}`)
    await screen.findByRole('heading', { name: 'Maria Alvarez' })

    await user.click(screen.getByRole('button', { name: 'Delete' }))
    const dialog = await screen.findByRole('alertdialog')
    expect(within(dialog).getByText(/every clinical note/)).toBeInTheDocument()
    expect(calls.filter((call) => call.method === 'DELETE')).toHaveLength(0)
    await user.click(within(dialog).getByRole('button', { name: 'Delete patient' }))

    await waitFor(() => expect(router.state.location.pathname).toBe('/patients'))
    expect(await screen.findByText('Maria Alvarez deleted')).toBeInTheDocument()
    expect(calls.filter((call) => call.method === 'DELETE')).toHaveLength(1)
    // The deleted record is dropped from the cache, not fetched again.
    const recordReads = calls.filter(
      (call) => call.method === 'GET' && call.url.pathname === `/api/patients/${maria.id}`,
    )
    expect(recordReads).toHaveLength(1)
  })

  it('says so when no patient has the ID in the link, and offers no retry', async () => {
    const notFound = () => apiError(404, 'PATIENT_NOT_FOUND', 'Patient not found.')
    mockApi({
      'GET /patients/stats': () => json(stats),
      [`GET /patients/${maria.id}`]: notFound,
      [`GET /patients/${maria.id}/notes`]: notFound,
    })

    renderApp(`/patients/${maria.id}`)

    expect(await screen.findByRole('heading', { name: 'Patient not found' })).toBeInTheDocument()
    // A wrong ID gives the same answer again, so there is nothing to retry.
    expect(screen.queryByRole('button', { name: 'Try again' })).not.toBeInTheDocument()
    expect(screen.queryByLabelText('New note')).not.toBeInTheDocument()
  })
})
