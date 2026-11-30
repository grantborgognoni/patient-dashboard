import {
  MagnifyingGlassIcon,
  SquaresFourIcon,
  UserPlusIcon,
  UsersThreeIcon,
  WarningIcon,
  type Icon,
} from '@phosphor-icons/react'
import { useQuery } from '@tanstack/react-query'
import { useNavigate, useRouterState } from '@tanstack/react-router'
import { useEffect, useState } from 'react'

import {
  Command,
  CommandDialog,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command'
import { PatientAvatar } from '@/features/patients/components/patient-avatar'
import { StatusBadge } from '@/features/patients/components/status-badge'
import { patientListQuery } from '@/features/patients/queries'
import { patientSearchDefaults } from '@/features/patients/search'
import { formatDate } from '@/lib/format'

const MAX_RESULTS = 8
const SEARCH_DEBOUNCE_MS = 200

interface CommandPaletteDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

interface PageCommand {
  label: string
  icon: Icon
  path: string
  run: () => Promise<void>
}

/**
 * The palette's contents. It uses the same search endpoint and query cache as
 * the patient list, so a search made here is already loaded when the person
 * opens the list.
 */
export default function CommandPaletteDialog({ open, onOpenChange }: CommandPaletteDialogProps) {
  const [text, setText] = useState('')
  const [query, setQuery] = useState('')
  const navigate = useNavigate()
  const location = useRouterState({ select: (state) => state.location.href })

  useEffect(() => {
    const timer = setTimeout(() => setQuery(text.trim()), SEARCH_DEBOUNCE_MS)
    return () => clearTimeout(timer)
  }, [text])

  const results = useQuery({
    ...patientListQuery({ ...patientSearchDefaults, q: query }),
    enabled: open && query.length > 0,
  })

  function close() {
    onOpenChange(false)
    setText('')
    setQuery('')
  }

  /** Close the palette, then navigate. Each call site keeps the router's type checks. */
  function go(navigation: () => Promise<void>) {
    close()
    void navigation()
  }

  const typed = text.trim().toLowerCase()
  const pages: PageCommand[] = [
    { label: 'Dashboard', icon: SquaresFourIcon, path: '/', run: () => navigate({ to: '/' }) },
    {
      label: 'All patients',
      icon: UsersThreeIcon,
      path: '/patients',
      run: () => navigate({ to: '/patients' }),
    },
    {
      label: 'Critical patients',
      icon: WarningIcon,
      path: '/patients?status=%5B%22critical%22%5D',
      run: () => navigate({ to: '/patients', search: { status: ['critical'] } }),
    },
    {
      label: 'Add patient',
      icon: UserPlusIcon,
      path: '/patients/new',
      run: () => navigate({ to: '/patients/new' }),
    },
  ]
  // Offer every page except the one the person is already on, narrowed by what they typed.
  const matchingPages = pages.filter(
    (page) => page.path !== location && page.label.toLowerCase().includes(typed),
  )

  const isSearching = typed.length > 0
  // While the debounce or the request is in flight, say so. Don't claim "no matches" yet.
  const isWaiting = isSearching && (query !== text.trim() || results.isPending)
  const patients = isSearching && !isWaiting && results.isSuccess ? results.data : null
  const nothingFound =
    patients !== null && patients.items.length === 0 && matchingPages.length === 0

  return (
    <CommandDialog
      open={open}
      onOpenChange={(next) => (next ? onOpenChange(true) : close())}
      title="Find a patient"
      description="Search by name, record number or email, or jump to a page."
      className="max-sm:top-4 sm:max-w-xl"
    >
      {/* The server does the matching, so cmdk's own filtering is turned off. */}
      <Command shouldFilter={false}>
        <CommandInput
          value={text}
          onValueChange={setText}
          placeholder="Search by name, record number or email"
        />
        <CommandList className="max-h-96 p-1">
          {isSearching && isWaiting && !results.isError && (
            <p className="px-3 py-6 text-center text-sm text-muted-foreground">Searching…</p>
          )}

          {isSearching && results.isError && (
            <p role="alert" className="px-3 py-6 text-center text-sm text-destructive">
              The search didn't load. Check your connection and type again.
            </p>
          )}

          {nothingFound && (
            <p className="px-3 py-6 text-center text-sm text-muted-foreground">
              No patient's name, record number or email matches “{query}”.
            </p>
          )}

          {patients !== null && patients.items.length > 0 && (
            <CommandGroup heading="Patients">
              {patients.items.slice(0, MAX_RESULTS).map((patient) => (
                <CommandItem
                  key={patient.id}
                  value={patient.id}
                  className="[&>svg:last-child]:hidden"
                  onSelect={() =>
                    go(() =>
                      navigate({ to: '/patients/$patientId', params: { patientId: patient.id } }),
                    )
                  }
                >
                  <PatientAvatar patient={patient} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">{patient.name}</span>
                    {/* Enough to tell two people with the same name apart. */}
                    <span className="tabular block truncate text-xs text-muted-foreground">
                      {patient.mrn}, born {formatDate(patient.date_of_birth)}, age {patient.age}
                    </span>
                  </span>
                  <StatusBadge status={patient.status} />
                </CommandItem>
              ))}
              {patients.total > MAX_RESULTS && (
                <CommandItem
                  value="see-all"
                  className="[&>svg:last-child]:hidden"
                  onSelect={() => go(() => navigate({ to: '/patients', search: { q: query } }))}
                >
                  <MagnifyingGlassIcon aria-hidden="true" />
                  See all {patients.total} matches in the patient list
                </CommandItem>
              )}
            </CommandGroup>
          )}

          {matchingPages.length > 0 && (
            <CommandGroup heading="Go to">
              {matchingPages.map((page) => (
                <CommandItem
                  key={page.label}
                  value={page.label}
                  className="[&>svg:last-child]:hidden"
                  onSelect={() => go(page.run)}
                >
                  <page.icon aria-hidden="true" />
                  {page.label}
                </CommandItem>
              ))}
            </CommandGroup>
          )}
        </CommandList>
      </Command>
    </CommandDialog>
  )
}
