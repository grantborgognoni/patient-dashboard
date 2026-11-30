import { cn } from 'cn'
import { SearchIcon, XIcon } from 'lucide-react'
import { useEffect, useState } from 'react'

import type { PatientSort, PatientStatus, SortOrder } from '@/api/schema'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'

import type { PatientSearch } from '../search'
import { STATUS_META, STATUS_ORDER } from '../status'

const SEARCH_DEBOUNCE_MS = 300

/** Sort choices for the phone layout, where there are no column headers to press. */
const SORT_CHOICES: { label: string; sort: PatientSort; order: SortOrder }[] = [
  { label: 'Name, A to Z', sort: 'name', order: 'asc' },
  { label: 'Name, Z to A', sort: 'name', order: 'desc' },
  { label: 'Most urgent first', sort: 'status', order: 'asc' },
  { label: 'Most recent visit', sort: 'last_visit', order: 'desc' },
  { label: 'Oldest visit', sort: 'last_visit', order: 'asc' },
  { label: 'Youngest first', sort: 'age', order: 'asc' },
  { label: 'Oldest first', sort: 'age', order: 'desc' },
]

interface PatientListToolbarProps {
  search: PatientSearch
  onSearchChange: (changes: Partial<PatientSearch>) => void
}

export function PatientListToolbar({ search, onSearchChange }: PatientListToolbarProps) {
  // The input keeps its own state so typing is instant. The URL, and with it
  // the request, follows 300 ms after the last keystroke.
  const [text, setText] = useState(search.q)

  // Follow the URL when it changes from outside: the back button, a sidebar
  // link or "clear filters". Adjusting state during render avoids a second pass.
  const [syncedQuery, setSyncedQuery] = useState(search.q)
  if (search.q !== syncedQuery) {
    setSyncedQuery(search.q)
    if (search.q !== text.trim()) setText(search.q)
  }

  useEffect(() => {
    const settled = text.trim()
    if (settled === search.q) return
    const timer = setTimeout(() => onSearchChange({ q: settled }), SEARCH_DEBOUNCE_MS)
    return () => clearTimeout(timer)
  }, [text, search.q, onSearchChange])

  function toggleStatus(status: PatientStatus) {
    const next = search.status.includes(status)
      ? search.status.filter((item) => item !== status)
      : [...search.status, status]
    onSearchChange({ status: next })
  }

  const sortValue = `${search.sort}:${search.order}`
  const sortIsListed = SORT_CHOICES.some((c) => `${c.sort}:${c.order}` === sortValue)

  return (
    <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
      <div className="relative w-full lg:max-w-sm">
        <SearchIcon
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
        />
        <Input
          type="search"
          aria-label="Search patients by name, record number or email"
          placeholder="Search by name, record number or email"
          className="h-9 bg-card pr-9 pl-8 [&::-webkit-search-cancel-button]:hidden"
          value={text}
          onChange={(event) => setText(event.target.value)}
        />
        {text && (
          <Button
            variant="ghost"
            size="icon-sm"
            className="absolute top-1/2 right-1 -translate-y-1/2"
            aria-label="Clear search"
            onClick={() => {
              setText('')
              onSearchChange({ q: '' })
            }}
          >
            <XIcon />
          </Button>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <fieldset className="flex flex-wrap gap-1.5">
          <legend className="sr-only">Filter by status</legend>
          {STATUS_ORDER.map((status) => {
            const pressed = search.status.includes(status)
            return (
              <Button
                key={status}
                variant="outline"
                size="lg"
                aria-pressed={pressed}
                className={cn(
                  'bg-card',
                  pressed && 'border-primary bg-accent font-semibold hover:bg-accent',
                )}
                onClick={() => toggleStatus(status)}
              >
                {STATUS_META[status].label}
              </Button>
            )
          })}
        </fieldset>

        <NativeSelect
          aria-label="Sort patients"
          className="md:hidden"
          value={sortIsListed ? sortValue : ''}
          onChange={(event) => {
            const [sort, order] = event.target.value.split(':') as [PatientSort, SortOrder]
            onSearchChange({ sort, order })
          }}
        >
          {!sortIsListed && <NativeSelectOption value="">Custom sort</NativeSelectOption>}
          {SORT_CHOICES.map((choice) => (
            <NativeSelectOption
              key={`${choice.sort}:${choice.order}`}
              value={`${choice.sort}:${choice.order}`}
            >
              {choice.label}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </div>
    </div>
  )
}
