import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { json, mockApi } from '@/test/api-mock'
import { patient, stats } from '@/test/fixtures'
import { renderApp } from '@/test/render'

describe('breadcrumbs', () => {
  it("shows the patient's name and links back to the list", async () => {
    const record = patient()
    mockApi({
      'GET /patients/stats': () => json(stats),
      [`GET /patients/${record.id}`]: () => json(record),
      [`GET /patients/${record.id}/notes`]: () => json([]),
      [`GET /patients/${record.id}/summary`]: () =>
        json({ overview: 'Overview.', narrative: 'Narrative.', narrative_source: 'template' }),
    })

    renderApp(`/patients/${record.id}`)

    const trail = within(await screen.findByRole('navigation', { name: 'breadcrumb' }))
    expect(await trail.findByText('Maria Alvarez')).toHaveAttribute('aria-current', 'page')
    expect(trail.getByRole('link', { name: 'Patients' })).toHaveAttribute('href', '/patients')
  })

  it('names an unknown address as not found and offers the way home', async () => {
    mockApi({ 'GET /patients/stats': () => json(stats) })

    renderApp('/nope')

    expect(await screen.findByRole('heading', { name: 'Page not found' })).toBeInTheDocument()
    const trail = within(screen.getByRole('navigation', { name: 'breadcrumb' }))
    // The current page is the unknown one, not the dashboard.
    expect(trail.getByText('Page not found')).toHaveAttribute('aria-current', 'page')
    expect(trail.getByRole('link', { name: 'Dashboard' })).toHaveAttribute('href', '/')
  })

  it('names the patient from the path on the first frame, before the record loads', async () => {
    const record = patient()
    let respond = () => {}
    const requested = new Promise<void>((resolve) => (respond = resolve))
    mockApi({
      'GET /patients/stats': () => json(stats),
      [`GET /patients/${record.id}`]: async () => {
        await requested
        return json(record)
      },
      [`GET /patients/${record.id}/notes`]: () => json([]),
      [`GET /patients/${record.id}/summary`]: () =>
        json({ overview: 'Overview.', narrative: 'Narrative.', narrative_source: 'template' }),
    })

    renderApp(`/patients/${record.id}`)

    const trail = within(await screen.findByRole('navigation', { name: 'breadcrumb' }))
    // A placeholder, never "Page not found", while the record is on its way.
    expect(await trail.findByText('Patient')).toBeInTheDocument()
    respond()
    expect(await trail.findByText('Maria Alvarez')).toBeInTheDocument()
  })
})
