import { screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { apiError, json, mockApi } from '@/test/api-mock'
import { listItem, page, patient, stats } from '@/test/fixtures'
import { renderApp } from '@/test/render'

const maria = listItem()

function dashboardHandlers() {
  return {
    'GET /patients/stats': () => json(stats),
  }
}

describe('command palette', () => {
  it('opens with the keyboard, finds a patient, and opens their record', async () => {
    const record = patient()
    const calls = mockApi({
      ...dashboardHandlers(),
      'GET /patients': ({ url }) =>
        json(url.searchParams.get('q') === 'alva' ? page([maria]) : page([])),
      [`GET /patients/${maria.id}`]: () => json(record),
      [`GET /patients/${maria.id}/notes`]: () => json([]),
      [`GET /patients/${maria.id}/summary`]: () =>
        json({ overview: 'Overview.', narrative: 'Narrative.', narrative_source: 'template' }),
    })
    const { user, router } = renderApp('/')
    await screen.findByRole('heading', { name: 'Dashboard' })

    await user.keyboard('{Control>}k{/Control}')
    const dialog = await screen.findByRole('dialog')
    await user.type(within(dialog).getByRole('combobox'), 'alva')

    expect(await within(dialog).findByText('Maria Alvarez')).toBeInTheDocument()
    // The row carries the birth date and age, to tell two people with one name apart.
    expect(within(dialog).getByText('MRN-100001, born Mar 14, 1972, age 54')).toBeInTheDocument()

    await user.keyboard('{Enter}')

    await waitFor(() => expect(router.state.location.pathname).toBe(`/patients/${maria.id}`))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    // One request for the settled text, not one per keystroke.
    expect(calls.filter((call) => call.url.searchParams.get('q')?.startsWith('a'))).toHaveLength(1)
  })

  it('finds a page by name, and leaves out the page the person is on', async () => {
    mockApi({ ...dashboardHandlers(), 'GET /patients': () => json(page([])) })
    const { user } = renderApp('/')
    await screen.findByRole('heading', { name: 'Dashboard' })

    await user.keyboard('{Control>}k{/Control}')
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).queryByRole('option', { name: 'Dashboard' })).not.toBeInTheDocument()

    await user.type(within(dialog).getByRole('combobox'), 'add')

    expect(await within(dialog).findByRole('option', { name: 'Add patient' })).toBeInTheDocument()
    expect(within(dialog).queryByRole('option', { name: 'All patients' })).not.toBeInTheDocument()
  })

  it('offers page shortcuts before anything is typed', async () => {
    mockApi({ ...dashboardHandlers(), 'GET /patients': () => json(page([maria])) })
    const { user, router } = renderApp('/')
    await screen.findByRole('heading', { name: 'Dashboard' })

    await user.click(screen.getAllByRole('button', { name: /Find a patient/ })[0]!)
    const dialog = await screen.findByRole('dialog')
    await user.click(within(dialog).getByRole('option', { name: 'Critical patients' }))

    await waitFor(() => expect(router.state.location.search).toEqual({ status: ['critical'] }))
  })

  it('says when nothing matches, and when the search fails', async () => {
    let fail = false
    mockApi({
      ...dashboardHandlers(),
      'GET /patients': ({ url }) => {
        if (!url.searchParams.has('q')) return json(page([maria]))
        return fail ? apiError(400, 'HTTP_ERROR', 'Bad request.') : json(page([]))
      },
    })
    const { user } = renderApp('/')
    await screen.findByRole('heading', { name: 'Dashboard' })

    await user.keyboard('{Control>}k{/Control}')
    const dialog = await screen.findByRole('dialog')
    const input = within(dialog).getByRole('combobox')

    await user.type(input, 'zzz')
    expect(
      await within(dialog).findByText("No patient's name, record number or email matches “zzz”."),
    ).toBeInTheDocument()

    fail = true
    await user.clear(input)
    await user.type(input, 'qqq')
    expect(await within(dialog).findByRole('alert')).toHaveTextContent("The search didn't load")
  })
})
