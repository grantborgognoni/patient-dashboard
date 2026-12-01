import { screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { json, mockApi } from '@/test/api-mock'
import { stats } from '@/test/fixtures'
import { renderApp } from '@/test/render'

const page = vi.hoisted(() => ({ broken: true }))

// Stands in for a page with a bug: it throws while it renders, until told otherwise.
vi.mock('@/features/dashboard/components/dashboard-page', () => ({
  DashboardPage: () => {
    if (page.broken) throw new Error('A bug in this page')
    return <h1>Dashboard recovered</h1>
  },
}))

describe('a page that throws while it renders', () => {
  it('shows a fallback with a retry and a way back, never a blank screen', async () => {
    // React reports the caught error to the console. That is expected here.
    vi.spyOn(console, 'error').mockImplementation(() => {})
    mockApi({ 'GET /patients/stats': () => json(stats) })

    const { user } = renderApp('/')

    expect(await screen.findByText("This page can't be shown")).toBeInTheDocument()
    // The exception's own message is for developers and stays out of the page.
    expect(screen.queryByText(/A bug in this page/)).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Go to the dashboard' })).toHaveAttribute('href', '/')

    page.broken = false
    await user.click(screen.getByRole('button', { name: 'Try again' }))

    expect(await screen.findByRole('heading', { name: 'Dashboard recovered' })).toBeInTheDocument()
  })
})
