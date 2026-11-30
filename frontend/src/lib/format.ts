const dateFormat = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeZone: 'UTC' })
const dateTimeFormat = new Intl.DateTimeFormat('en-US', {
  dateStyle: 'medium',
  timeStyle: 'short',
})

/**
 * Format a calendar date such as "1972-03-14".
 *
 * A date of birth has no time zone. `new Date("1972-03-14")` is midnight UTC,
 * which is the evening of the 13th in the Americas, so the parts are read as
 * UTC and formatted as UTC to keep the day the server sent.
 */
export function formatDate(isoDate: string | null | undefined): string {
  if (!isoDate) return 'Not recorded'
  const date = new Date(`${isoDate.slice(0, 10)}T00:00:00Z`)
  return Number.isNaN(date.getTime()) ? isoDate : dateFormat.format(date)
}

/** Format an instant, such as a note timestamp, in the viewer's time zone. */
export function formatDateTime(isoDateTime: string): string {
  const date = new Date(isoDateTime)
  return Number.isNaN(date.getTime()) ? isoDateTime : dateTimeFormat.format(date)
}

/** Today's date as "YYYY-MM-DD" in the viewer's time zone. */
export function todayIsoDate(): string {
  const now = new Date()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${now.getFullYear()}-${month}-${day}`
}

/** The current time in the format a datetime-local input expects. */
export function nowForDateTimeInput(): string {
  const now = new Date()
  const hours = String(now.getHours()).padStart(2, '0')
  const minutes = String(now.getMinutes()).padStart(2, '0')
  return `${todayIsoDate()}T${hours}:${minutes}`
}

export function pluralize(count: number, singular: string, plural = `${singular}s`): string {
  return `${count.toLocaleString('en-US')} ${count === 1 ? singular : plural}`
}

const relativeFormat = new Intl.RelativeTimeFormat('en-US', { numeric: 'auto' })
const DAY_MS = 24 * 60 * 60 * 1000

/**
 * A calendar date relative to today: "today", "yesterday", "6 days ago",
 * "3 weeks ago", "2 years ago".
 */
export function formatRelativeDate(isoDate: string, today: string = todayIsoDate()): string {
  const days = Math.round(
    (Date.parse(`${isoDate}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / DAY_MS,
  )
  if (Number.isNaN(days)) return isoDate
  const distance = Math.abs(days)
  let text: string
  if (distance < 14) text = relativeFormat.format(days, 'day')
  else if (distance < 60) text = relativeFormat.format(Math.round(days / 7), 'week')
  else if (distance < 365) text = relativeFormat.format(Math.round(days / 30), 'month')
  else text = relativeFormat.format(Math.round(days / 365), 'year')
  // It stands alone in a column or a cell, so it starts with a capital.
  return text.charAt(0).toUpperCase() + text.slice(1)
}
