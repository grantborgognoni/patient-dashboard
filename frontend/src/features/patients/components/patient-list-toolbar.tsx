import { CheckIcon, MagnifyingGlassIcon, XIcon } from '@phosphor-icons/react'
import { cn } from 'cn'
import { useCallback, useEffect, useRef, useState } from 'react'

import type { PatientSort, PatientStatus, SortOrder } from '@/api/schema'
import { OptionSelect, type SelectOption } from '@/components/option-select'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Kbd } from '@/components/ui/kbd'
import { useHotkey } from '@/hooks/use-hotkey'

import type { PatientSearch } from '../search'
import { STATUS_META, STATUS_ORDER } from '../status'

const SEARCH_DEBOUNCE_MS = 300

type SortChoice = `${PatientSort}:${SortOrder}`

/** Sort choices for the phone layout, where there are no column headers to press. */
const SORT_CHOICES: SelectOption<SortChoice>[] = [
  { value: 'name:asc', label: 'Name, A to Z' },
  { value: 'name:desc', label: 'Name, Z to A' },
  { value: 'status:asc', label: 'Most urgent first' },
  { value: 'last_visit:desc', label: 'Most recent visit' },
  { value: 'last_visit:asc', label: 'Oldest visit' },
  { value: 'age:asc', label: 'Youngest first' },
  { value: 'age:desc', label: 'Oldest first' },
]

interface PatientListToolbarProps {
  search: PatientSearch
  onSearchChange: (changes: Partial<PatientSearch>) => void
  /** The result count, such as "11 patients match". Absent while it loads. */
  summary?: string
  /** Remove the search and every filter. Absent when none is applied. */
  onClear?: () => void
}

export function PatientListToolbar({
  search,
  onSearchChange,
  summary,
  onClear,
}: PatientListToolbarProps) {
  // The input keeps its own state so typing is instant. The URL, and with it
  // the request, follows 300 ms after the last keystroke.
  const [text, setText] = useState(search.q)
  // The last value this component wrote to the URL.
  const [pushedQuery, setPushedQuery] = useState(search.q)

  // Follow the URL when something else changes it: the back button, a sidebar
  // link or "clear filters". When the URL only caught up with our own update,
  // leave the input alone, because the person may have typed more since.
  const [syncedQuery, setSyncedQuery] = useState(search.q)
  if (search.q !== syncedQuery) {
    setSyncedQuery(search.q)
    if (search.q !== pushedQuery) {
      setPushedQuery(search.q)
      setText(search.q)
    }
  }

  const pushQuery = useCallback(
    (q: string) => {
      setPushedQuery(q)
      onSearchChange({ q })
    },
    [onSearchChange],
  )

  useEffect(() => {
    const settled = text.trim()
    if (settled === pushedQuery) return
    const timer = setTimeout(() => pushQuery(settled), SEARCH_DEBOUNCE_MS)
    return () => clearTimeout(timer)
  }, [text, pushedQuery, pushQuery])

  const inputRef = useRef<HTMLInputElement>(null)
  useHotkey(
    '/',
    useCallback(() => inputRef.current?.focus(), []),
  )

  function toggleStatus(status: PatientStatus) {
    const next = search.status.includes(status)
      ? search.status.filter((item) => item !== status)
      : [...search.status, status]
    onSearchChange({ status: next })
  }

  const sortChoice: SortChoice = `${search.sort}:${search.order}`
  // A sort set from a column header may not be in the short phone list.
  const sortOptions = SORT_CHOICES.some((choice) => choice.value === sortChoice)
    ? SORT_CHOICES
    : [{ value: sortChoice, label: 'Custom sort' }, ...SORT_CHOICES]

  return (
    <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
      <div className="relative w-full lg:max-w-sm">
        <MagnifyingGlassIcon
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
        />
        <Input
          ref={inputRef}
          type="search"
          aria-label="Search patients by name, record number or email"
          placeholder="Search by name, record number or email"
          maxLength={100}
          className="pr-9 pl-9 [&::-webkit-search-cancel-button]:hidden"
          value={text}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={(event) => {
            // Down moves into the results, the way a search box is expected to.
            if (event.key === 'ArrowDown') {
              event.preventDefault()
              document.querySelector<HTMLElement>('[data-patient-row] a')?.focus()
            }
          }}
        />
        {!text && (
          <Kbd className="absolute top-1/2 right-2 hidden -translate-y-1/2 md:inline-flex">/</Kbd>
        )}
        {text && (
          <Button
            variant="ghost"
            size="icon-sm"
            className="absolute top-1/2 right-1 -translate-y-1/2"
            aria-label="Clear search"
            onClick={() => {
              setText('')
              pushQuery('')
              inputRef.current?.focus()
            }}
          >
            <XIcon />
          </Button>
        )}
      </div>

      <div className="flex flex-1 flex-wrap items-center gap-2">
        <fieldset className="flex flex-wrap gap-1.5">
          <legend className="sr-only">Filter by status</legend>
          {STATUS_ORDER.map((status) => {
            const pressed = search.status.includes(status)
            return (
              <Button
                key={status}
                variant="outline"
                aria-pressed={pressed}
                className={cn(
                  pressed &&
                    'border-primary/40 bg-accent font-semibold text-accent-foreground hover:bg-accent',
                )}
                onClick={() => toggleStatus(status)}
              >
                {pressed && <CheckIcon weight="bold" aria-hidden="true" />}
                {STATUS_META[status].label}
              </Button>
            )
          })}
        </fieldset>

        <OptionSelect
          aria-label="Sort patients"
          className="md:hidden"
          value={sortChoice}
          options={sortOptions}
          onValueChange={(choice) => {
            const [sort, order] = choice.split(':') as [PatientSort, SortOrder]
            onSearchChange({ sort, order })
          }}
        />

        {onClear && (
          <Button variant="ghost" className="text-muted-foreground" onClick={onClear}>
            Clear
          </Button>
        )}

        <p className="tabular ml-auto min-h-5 text-sm text-muted-foreground" aria-live="polite">
          {summary}
        </p>
      </div>
    </div>
  )
}
