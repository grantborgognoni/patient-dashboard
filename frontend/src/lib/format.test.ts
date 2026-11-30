import { describe, expect, it } from 'vitest'

import { formatDate, formatRelativeDate, pluralize } from './format'

describe('formatDate', () => {
  it('keeps the calendar day in every time zone', () => {
    // 1972-03-14 is midnight UTC, which is still March 13 in the Americas.
    expect(formatDate('1972-03-14')).toBe('Mar 14, 1972')
  })

  it('names a missing date', () => {
    expect(formatDate(null)).toBe('Not recorded')
  })
})

describe('pluralize', () => {
  it('uses the singular for one', () => {
    expect(pluralize(1, 'patient')).toBe('1 patient')
    expect(pluralize(1500, 'patient')).toBe('1,500 patients')
  })
})

describe('formatRelativeDate', () => {
  const today = '2026-11-30'

  it.each([
    ['2026-11-30', 'Today'],
    ['2026-11-29', 'Yesterday'],
    ['2026-11-24', '6 days ago'],
    ['2026-11-09', '3 weeks ago'],
    ['2026-05-27', '6 months ago'],
  ])('formats %s as "%s"', (date, expected) => {
    expect(formatRelativeDate(date, today)).toBe(expected)
  })

  it('counts in years after the first one', () => {
    expect(formatRelativeDate('2024-10-26', today)).toBe('2 years ago')
  })
})
