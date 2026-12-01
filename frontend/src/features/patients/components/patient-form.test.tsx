import { act, screen, waitFor } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { apiError, json, mockApi, mockNetworkDown } from '@/test/api-mock'
import { page, patient, stats } from '@/test/fixtures'
import { renderApp } from '@/test/render'

import { patientKeys } from '../queries'

const base = {
  'GET /patients': () => json(page([])),
  'GET /patients/stats': () => json(stats),
}

async function fillRequiredFields(user: ReturnType<typeof renderApp>['user']) {
  await user.type(await screen.findByLabelText(/^First name/), 'Maria')
  await user.type(screen.getByLabelText(/^Last name/), 'Alvarez')
  await user.type(screen.getByLabelText(/^Date of birth/), '1972-03-14')
}

function submitButton() {
  return screen.getByRole('button', { name: 'Add patient' })
}

describe('patient form', () => {
  it('validates on the client and sends nothing when fields are invalid', async () => {
    const calls = mockApi(base)
    const { user } = renderApp('/patients/new')

    await user.type(await screen.findByLabelText('Email'), 'not-an-email')
    await user.click(submitButton())

    expect(await screen.findByText('Enter a first name.')).toBeInTheDocument()
    expect(screen.getByText('Enter a last name.')).toBeInTheDocument()
    expect(screen.getByText('Enter a date of birth.')).toBeInTheDocument()
    expect(screen.getByText('Enter a valid email address.')).toBeInTheDocument()
    expect(screen.getByLabelText(/^First name/)).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByLabelText(/^First name/)).toHaveFocus()
    expect(calls.filter((call) => call.method === 'POST')).toHaveLength(0)
  })

  it('rejects a last visit before the date of birth', async () => {
    mockApi(base)
    const { user } = renderApp('/patients/new')

    await fillRequiredFields(user)
    await user.type(screen.getByLabelText('Last visit'), '1960-01-01')
    await user.click(submitButton())

    expect(
      await screen.findByText("Last visit can't be before the date of birth."),
    ).toBeInTheDocument()
  })

  it('creates the patient, sends empty fields as null, and opens the new record', async () => {
    const created = patient()
    const calls = mockApi({
      ...base,
      'POST /patients': () => json(created, 201),
      [`GET /patients/${created.id}/notes`]: () => json([]),
      [`GET /patients/${created.id}/summary`]: () =>
        json({ overview: 'Overview.', narrative: 'Narrative.', narrative_source: 'template' }),
    })
    const { user, router } = renderApp('/patients/new')

    await fillRequiredFields(user)
    await user.type(screen.getByLabelText('Allergies'), 'Penicillin{Enter}latex,')
    await user.click(submitButton())

    await waitFor(() => expect(router.state.location.pathname).toBe(`/patients/${created.id}`))
    expect(await screen.findByText('Maria Alvarez added')).toBeInTheDocument()
    expect(calls.find((call) => call.method === 'POST')!.body).toEqual({
      first_name: 'Maria',
      last_name: 'Alvarez',
      date_of_birth: '1972-03-14',
      email: null,
      phone: null,
      address_line1: null,
      address_line2: null,
      city: null,
      state: null,
      postal_code: null,
      blood_type: null,
      status: 'active',
      allergies: ['Penicillin', 'latex'],
      conditions: [],
      last_visit: null,
    })
  })

  it('shows a server validation error on the field it names', async () => {
    mockApi({
      ...base,
      'POST /patients': () =>
        apiError(422, 'VALIDATION_ERROR', 'The request has invalid fields.', [
          { field: 'phone', message: 'Enter a valid phone number, such as (555) 010-1234.' },
        ]),
    })
    const { user } = renderApp('/patients/new')

    await fillRequiredFields(user)
    await user.click(submitButton())

    expect(
      await screen.findByText('Enter a valid phone number, such as (555) 010-1234.'),
    ).toBeInTheDocument()
    expect(screen.getByLabelText('Phone')).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByLabelText('Phone')).toHaveFocus()
  })

  it('shows a server rule about the whole record above the buttons', async () => {
    mockApi({
      ...base,
      'POST /patients': () =>
        apiError(422, 'VALIDATION_ERROR', 'The request has invalid fields.', [
          { field: 'request', message: "Last visit can't be before the date of birth." },
        ]),
    })
    const { user } = renderApp('/patients/new')

    await fillRequiredFields(user)
    await user.click(submitButton())

    expect(
      await screen.findByText("Last visit can't be before the date of birth."),
    ).toBeInTheDocument()
  })

  it('sends the status and blood type chosen from the selects', async () => {
    const created = patient()
    const calls = mockApi({
      ...base,
      'POST /patients': () => json(created, 201),
      [`GET /patients/${created.id}/notes`]: () => json([]),
      [`GET /patients/${created.id}/summary`]: () =>
        json({ overview: 'Overview.', narrative: 'Narrative.', narrative_source: 'template' }),
    })
    const { user } = renderApp('/patients/new')
    await fillRequiredFields(user)

    await user.click(screen.getByRole('combobox', { name: 'Status' }))
    await user.click(await screen.findByRole('option', { name: 'Critical' }))
    await user.click(screen.getByRole('combobox', { name: 'Blood type' }))
    await user.click(await screen.findByRole('option', { name: 'AB-' }))
    await user.click(submitButton())

    await waitFor(() => expect(calls.some((call) => call.method === 'POST')).toBe(true))
    expect(calls.find((call) => call.method === 'POST')!.body).toMatchObject({
      status: 'critical',
      blood_type: 'AB-',
    })
  })

  it('asks before it discards typed changes, and keeps them on request', async () => {
    mockApi(base)
    const { user, router } = renderApp('/patients/new')
    await user.type(await screen.findByLabelText(/^First name/), 'Maria')

    await user.click(screen.getByRole('button', { name: 'Cancel' }))

    const dialog = await screen.findByRole('alertdialog')
    expect(dialog).toHaveTextContent('Discard your changes?')
    await user.click(screen.getByRole('button', { name: 'Keep editing' }))
    expect(router.state.location.pathname).toBe('/patients/new')
    expect(screen.getByLabelText(/^First name/)).toHaveValue('Maria')

    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    await user.click(await screen.findByRole('button', { name: 'Discard changes' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/patients'))
  })

  it('leaves an untouched form without asking', async () => {
    mockApi(base)
    const { user, router } = renderApp('/patients/new')
    await screen.findByLabelText(/^First name/)

    await user.click(screen.getByRole('button', { name: 'Cancel' }))

    await waitFor(() => expect(router.state.location.pathname).toBe('/patients'))
  })

  it('takes two Backspaces to remove an allergy, and says when one is a duplicate', async () => {
    mockApi(base)
    const { user } = renderApp('/patients/new')
    const allergies = await screen.findByLabelText('Allergies')

    await user.type(allergies, 'Latex{Enter}latex{Enter}')
    expect(screen.getByText('latex is already added.')).toBeInTheDocument()

    await user.type(allergies, '{Backspace}')
    expect(screen.getByText('Press Backspace again to remove Latex.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Remove Latex' })).toBeInTheDocument()

    await user.type(allergies, '{Backspace}')
    expect(screen.queryByRole('button', { name: 'Remove Latex' })).not.toBeInTheDocument()
  })

  it('keeps what was typed when the network is down, and says what happened', async () => {
    mockApi(base)
    const { user } = renderApp('/patients/new')
    await fillRequiredFields(user)

    mockNetworkDown()
    await user.click(submitButton())

    expect(await screen.findByText("The patient wasn't saved")).toBeInTheDocument()
    expect(
      screen.getByText("Can't reach the server. Check your connection and try again."),
    ).toBeInTheDocument()
    expect(screen.getByLabelText(/^First name/)).toHaveValue('Maria')
    expect(submitButton()).toBeEnabled()
  })

  it('loads the record into the edit form and saves the changes', async () => {
    const existing = patient()
    const calls = mockApi({
      ...base,
      [`GET /patients/${existing.id}`]: () => json(existing),
      [`PUT /patients/${existing.id}`]: ({ body }) => json({ ...existing, ...(body as object) }),
      [`GET /patients/${existing.id}/notes`]: () => json([]),
      [`GET /patients/${existing.id}/summary`]: () =>
        json({ overview: 'Overview.', narrative: 'Narrative.', narrative_source: 'template' }),
    })
    const { user, router } = renderApp(`/patients/${existing.id}/edit`)

    const lastName = await screen.findByLabelText(/^Last name/)
    expect(lastName).toHaveValue('Alvarez')
    expect(screen.getByRole('combobox', { name: 'Blood type' })).toHaveTextContent('O+')
    expect(screen.getByText('Penicillin')).toBeInTheDocument()

    await user.clear(lastName)
    await user.type(lastName, 'Alvarez-Reyes')
    await user.click(screen.getByRole('button', { name: 'Remove Penicillin' }))
    await user.click(screen.getByRole('button', { name: 'Save changes' }))

    await waitFor(() => expect(router.state.location.pathname).toBe(`/patients/${existing.id}`))
    const sent = calls.find((call) => call.method === 'PUT')!.body as Record<string, unknown>
    expect(sent.last_name).toBe('Alvarez-Reyes')
    expect(sent.allergies).toEqual([])
    // PUT replaces the record, so unchanged fields are sent too.
    expect(sent.email).toBe('maria.alvarez@example.com')
    expect(Object.keys(sent)).toHaveLength(15)
  })

  it('keeps the edit form and what was typed when a background refresh fails', async () => {
    const existing = patient()
    let serverDown = false
    mockApi({
      ...base,
      [`GET /patients/${existing.id}`]: () =>
        serverDown ? apiError(503, 'UNAVAILABLE', 'Try again.') : json(existing),
    })
    const { user, queryClient } = renderApp(`/patients/${existing.id}/edit`)
    const phone = await screen.findByLabelText(/^Phone/)
    await user.clear(phone)
    await user.type(phone, '(901) 555-0199')

    // The record refreshes on its own, for example when the window regains focus.
    serverDown = true
    await act(() => queryClient.refetchQueries({ queryKey: patientKeys.detail(existing.id) }))
    expect(queryClient.getQueryState(patientKeys.detail(existing.id))?.status).toBe('error')
    // Let the failed state render before checking what is on screen.
    await act(() => new Promise((resolve) => setTimeout(resolve, 50)))

    expect(screen.queryByText("The patient didn't load")).not.toBeInTheDocument()
    expect(screen.getByLabelText(/^Phone/)).toHaveValue('(901) 555-0199')
  })
})
