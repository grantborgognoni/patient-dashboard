import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { cn } from 'cn'
import { useCallback } from 'react'

import type { PatientSort } from '@/api/schema'
import { QueryError } from '@/components/query-error'
import { Button, buttonVariants } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { pluralize } from '@/lib/format'

import { PAGE_SIZE, patientListQuery } from '../queries'
import { patientSearchDefaults, type PatientSearch } from '../search'
import { ListPagination } from './list-pagination'
import { PatientListToolbar } from './patient-list-toolbar'
import { PatientTable } from './patient-table'

interface PatientListPageProps {
  /** The list state, read from the URL by the route. */
  search: PatientSearch
  /** Write changes back to the URL. */
  onSearchChange: (changes: Partial<PatientSearch>) => void
}

/** Text columns start ascending. For dates, the most recent first is the useful default. */
const FIRST_ORDER: Record<PatientSort, 'asc' | 'desc'> = {
  name: 'asc',
  age: 'asc',
  status: 'asc',
  last_visit: 'desc',
  created_at: 'desc',
}

export function PatientListPage({ search, onSearchChange }: PatientListPageProps) {
  const query = useQuery(patientListQuery(search))
  const isFiltered = search.q !== '' || search.status.length > 0

  // A new search, filter or sort starts again from the first page. All keys
  // are written in one update, so the URL never holds a half-applied state.
  const changeFilters = useCallback(
    (changes: Partial<PatientSearch>) => onSearchChange({ ...changes, page: 1 }),
    [onSearchChange],
  )

  const { sort, order } = search
  const changeSort = useCallback(
    (column: PatientSort) => {
      const nextOrder = column === sort ? (order === 'asc' ? 'desc' : 'asc') : FIRST_ORDER[column]
      changeFilters({ sort: column, order: nextOrder })
    },
    [sort, order, changeFilters],
  )

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-baseline justify-between gap-3">
        <h1 className="text-2xl font-bold tracking-tight">Patients</h1>
        {query.isSuccess && (
          <p className="tabular text-sm text-muted-foreground" aria-live="polite">
            {pluralize(query.data.total, 'patient')}
            {isFiltered && ' match'}
          </p>
        )}
      </div>

      <PatientListToolbar search={search} onSearchChange={changeFilters} />

      {query.isPending && <ListSkeleton />}

      {query.isError && (
        <QueryError
          title="The patient list didn't load"
          error={query.error}
          onRetry={() => void query.refetch()}
        />
      )}

      {query.isSuccess && query.data.items.length === 0 && (
        <EmptyList
          isFiltered={isFiltered}
          onClear={() => changeFilters({ q: '', status: patientSearchDefaults.status })}
        />
      )}

      {query.isSuccess && query.data.items.length > 0 && (
        <>
          {/* Dimmed while the next result loads, so stale rows aren't mistaken for the answer. */}
          <div
            className={cn('transition-opacity', query.isPlaceholderData && 'opacity-60')}
            aria-busy={query.isPlaceholderData}
          >
            <PatientTable
              patients={query.data.items}
              sort={search.sort}
              order={search.order}
              onSortChange={changeSort}
            />
          </div>
          <ListPagination
            page={query.data.page}
            pages={query.data.pages}
            total={query.data.total}
            pageSize={PAGE_SIZE}
            onPageChange={(page) => onSearchChange({ page })}
          />
        </>
      )}
    </div>
  )
}

function ListSkeleton() {
  return (
    <div
      className="flex flex-col gap-px overflow-hidden rounded-lg border bg-card"
      aria-busy="true"
      aria-label="Loading patients"
    >
      {Array.from({ length: 8 }, (_, index) => (
        <div key={index} className="flex items-center gap-4 border-b px-4 py-3 last:border-b-0">
          <div className="flex flex-1 flex-col gap-1.5">
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-3 w-24" />
          </div>
          <Skeleton className="hidden h-4 w-28 md:block" />
          <Skeleton className="hidden h-4 w-24 md:block" />
          <Skeleton className="h-6 w-16" />
        </div>
      ))}
    </div>
  )
}

function EmptyList({ isFiltered, onClear }: { isFiltered: boolean; onClear: () => void }) {
  return (
    <div className="rounded-lg border border-dashed bg-card px-4 py-12 text-center">
      {isFiltered ? (
        <>
          <h2 className="font-semibold">No patients match</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Check the spelling, or search by record number.
          </p>
          <Button variant="outline" size="lg" className="mt-4" onClick={onClear}>
            Clear search and filters
          </Button>
        </>
      ) : (
        <>
          <h2 className="font-semibold">No patients yet</h2>
          <p className="mt-1 text-sm text-muted-foreground">Add the first patient to start.</p>
          <Link to="/patients/new" className={cn(buttonVariants({ size: 'lg' }), 'mt-4')}>
            Add patient
          </Link>
        </>
      )}
    </div>
  )
}
