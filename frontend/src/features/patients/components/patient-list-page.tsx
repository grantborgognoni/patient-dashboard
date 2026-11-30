import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { cn } from 'cn'
import { useCallback, useEffect, useMemo } from 'react'

import type { PatientSort } from '@/api/schema'
import { QueryError } from '@/components/query-error'
import { Button } from '@/components/ui/button'
import { buttonLinkClass } from '@/lib/button-link'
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

  // A page number past the end (an old link, or the last row of a page was
  // deleted) has no rows but is not "no patients". Go to the last real page.
  const isPastLastPage =
    query.isSuccess && query.data.items.length === 0 && query.data.total > 0 && search.page > 1
  const lastPage = query.data?.pages ?? 1
  useEffect(() => {
    if (isPastLastPage) onSearchChange({ page: lastPage })
  }, [isPastLastPage, lastPage, onSearchChange])

  const isLoading = query.isPending || isPastLastPage

  // Memoized, because a new element on every render would defeat the table's memo.
  const emptyState = useMemo(
    () => (
      <EmptyList
        isFiltered={isFiltered}
        onClear={() => changeFilters({ q: '', status: patientSearchDefaults.status })}
      />
    ),
    [isFiltered, changeFilters],
  )

  let summary: string | undefined
  if (query.isSuccess) {
    const { total } = query.data
    const verb = total === 1 ? 'matches' : 'match'
    summary = isFiltered ? `${pluralize(total, 'patient')} ${verb}` : pluralize(total, 'patient')
  }

  return (
    <div className="flex flex-col gap-4">
      {/* The header's breadcrumb names this page, so the title is for screen readers only. */}
      <h1 className="sr-only">Patients</h1>

      <PatientListToolbar
        search={search}
        onSearchChange={changeFilters}
        summary={summary}
        onClear={
          isFiltered
            ? () => changeFilters({ q: '', status: patientSearchDefaults.status })
            : undefined
        }
      />

      {query.isError ? (
        <QueryError
          title="The patient list didn't load"
          error={query.error}
          onRetry={() => void query.refetch()}
        />
      ) : (
        // Dimmed while the next result loads, so stale rows aren't mistaken for the answer.
        <div
          className={cn('transition-opacity duration-150', query.isPlaceholderData && 'opacity-60')}
          aria-busy={isLoading || query.isPlaceholderData}
          aria-label={isLoading ? 'Loading patients' : undefined}
        >
          <PatientTable
            patients={isLoading ? null : (query.data?.items ?? null)}
            sort={search.sort}
            order={search.order}
            onSortChange={changeSort}
            emptyState={emptyState}
          />
        </div>
      )}

      {query.isSuccess && query.data.items.length > 0 && (
        <ListPagination
          page={query.data.page}
          pages={query.data.pages}
          total={query.data.total}
          pageSize={PAGE_SIZE}
          onPageChange={(page) => onSearchChange({ page })}
        />
      )}
    </div>
  )
}

function EmptyList({ isFiltered, onClear }: { isFiltered: boolean; onClear: () => void }) {
  return (
    <div className="px-4 py-14 text-center">
      {isFiltered ? (
        <>
          <h2 className="text-base font-bold">No patients match</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Check the spelling, or search by record number.
          </p>
          <Button variant="outline" className="mt-4" onClick={onClear}>
            Clear search and filters
          </Button>
        </>
      ) : (
        <>
          <h2 className="text-base font-bold">No patients yet</h2>
          <p className="mt-1 text-sm text-muted-foreground">Add the first patient to start.</p>
          <Link to="/patients/new" className={buttonLinkClass(undefined, 'mt-4')}>
            Add patient
          </Link>
        </>
      )}
    </div>
  )
}
