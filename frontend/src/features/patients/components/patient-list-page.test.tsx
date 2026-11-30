import { screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { apiError, json, mockApi } from '@/test/api-mock'
import { listItem, page, stats } from '@/test/fixtures'
import { renderApp } from '@/test/render'

const maria = listItem()
const john = listItem({
  id: '22222222-2222-4222-8222-222222222222',
  mrn: 'MRN-100002',
  first_name: 'John',
  last_name: 'Smith',
  status: 'critical',
  last_visit: null,
})

/**
 * The table and the phone cards both render, and jsdom applies no CSS, so the
 * queries are scoped to the table. `table()` waits for it to appear.
 */
async function table() {
  return within(await screen.findByRole('table'))
}

describe('patient list', () => {
  it('shows a loading state, then the patients', async () => {
    let respond = () => {}
    const listRequested = new Promise<void>((resolve) => (respond = resolve))
    mockApi({
      // Hold the response until the test has seen the loading state.
      'GET /patients': async () => {
        await listRequested
        return json(page([maria, john]))
      },
      'GET /patients/stats': () => json(stats),
    })

    renderApp('/patients')

    expect(await screen.findByLabelText('Loading patients')).toBeInTheDocument()
    respond()
    expect(await (await table()).findByRole('link', { name: 'Maria Alvarez' })).toBeInTheDocument()
    expect((await table()).getByText('MRN-100002')).toBeInTheDocument()
    expect((await table()).getByText('Never seen')).toBeInTheDocument()
    expect(screen.getByText('2 patients')).toBeInTheDocument()
  })

  it('shows a failed load as an error with a retry, never as an empty list', async () => {
    let attempts = 0
    mockApi({
      'GET /patients': () => {
        attempts += 1
        // The first load and its two automatic retries fail. The manual retry works.
        return attempts <= 3
          ? apiError(500, 'INTERNAL_ERROR', 'Something went wrong on our side. Try again.')
          : json(page([maria]))
      },
      'GET /patients/stats': () => json(stats),
    })

    const { user } = renderApp('/patients')

    expect(await screen.findByText("The patient list didn't load")).toBeInTheDocument()
    expect(screen.getByText('Reference: test-request-id')).toBeInTheDocument()
    expect(screen.queryByText('No patients yet')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Try again' }))

    expect(await (await table()).findByRole('link', { name: 'Maria Alvarez' })).toBeInTheDocument()
  })

  it('reads search and filters from the URL and sends them to the API', async () => {
    const calls = mockApi({
      'GET /patients': () => json(page([john])),
      'GET /patients/stats': () => json(stats),
    })

    renderApp('/patients?q=smith&status=%5B%22critical%22%5D&sort=age&order=desc')

    await (await table()).findByRole('link', { name: 'John Smith' })
    const query = calls.find((call) => call.url.pathname === '/api/patients')!.url.searchParams
    expect(query.get('q')).toBe('smith')
    expect(query.getAll('status')).toEqual(['critical'])
    expect(query.get('sort')).toBe('age')
    expect(query.get('order')).toBe('desc')
    expect(screen.getByRole('searchbox')).toHaveValue('smith')
    expect(screen.getByRole('button', { name: 'Critical' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('columnheader', { name: /Age/ })).toHaveAttribute(
      'aria-sort',
      'descending',
    )
  })

  it('falls back to defaults when the URL holds invalid values', async () => {
    const calls = mockApi({
      'GET /patients': () => json(page([maria])),
      'GET /patients/stats': () => json(stats),
    })

    renderApp('/patients?sort=ssn&page=-4')

    await (await table()).findByRole('link', { name: 'Maria Alvarez' })
    const query = calls.find((call) => call.url.pathname === '/api/patients')!.url.searchParams
    expect(query.get('sort')).toBe('name')
    expect(query.get('page')).toBe('1')
  })

  it('searches after typing stops, and returns to the first page', async () => {
    const calls = mockApi({
      'GET /patients': ({ url }) =>
        json(url.searchParams.get('q') === 'smith' ? page([john]) : page([maria, john], 45)),
      'GET /patients/stats': () => json(stats),
    })

    const { user, router } = renderApp('/patients?page=2')
    await (await table()).findByRole('link', { name: 'Maria Alvarez' })

    await user.type(screen.getByRole('searchbox'), 'smith')

    await waitFor(() => expect(router.state.location.search).toEqual({ q: 'smith' }))
    await waitFor(() =>
      expect(
        within(screen.getByRole('table')).queryByRole('link', { name: 'Maria Alvarez' }),
      ).not.toBeInTheDocument(),
    )
    // One request for the settled text, not one for each of the five keystrokes.
    const searches = calls.filter((call) => call.url.searchParams.has('q'))
    expect(searches).toHaveLength(1)
    expect(searches[0]!.url.searchParams.get('page')).toBe('1')
  })

  it('sorts by a column, and reverses on a second press', async () => {
    mockApi({
      'GET /patients': () => json(page([maria, john])),
      'GET /patients/stats': () => json(stats),
    })

    const { user, router } = renderApp('/patients')
    await (await table()).findByRole('link', { name: 'Maria Alvarez' })

    await user.click(screen.getByRole('button', { name: 'Last visit' }))
    await waitFor(() =>
      expect(router.state.location.search).toEqual({ sort: 'last_visit', order: 'desc' }),
    )

    await user.click(screen.getByRole('button', { name: 'Last visit' }))
    await waitFor(() => expect(router.state.location.search).toEqual({ sort: 'last_visit' }))
  })

  it('offers to clear the filters when nothing matches', async () => {
    mockApi({
      'GET /patients': ({ url }) => json(url.searchParams.has('q') ? page([]) : page([maria])),
      'GET /patients/stats': () => json(stats),
    })

    const { user } = renderApp('/patients?q=zzz')

    expect(await screen.findByText('No patients match')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Clear search and filters' }))

    expect(await (await table()).findByRole('link', { name: 'Maria Alvarez' })).toBeInTheDocument()
    expect(screen.getByRole('searchbox')).toHaveValue('')
  })

  it('invites adding the first patient when there are none', async () => {
    mockApi({
      'GET /patients': () => json(page([])),
      'GET /patients/stats': () => json({ ...stats, total: 0 }),
    })

    renderApp('/patients')

    expect(await screen.findByText('No patients yet')).toBeInTheDocument()
  })
})
