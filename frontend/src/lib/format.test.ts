import { describe, expect, it } from 'vitest'

import { formatDate, pluralize } from './format'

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
