import { useQuery, type UseQueryResult } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'

import type { PagePatientListItem } from '@/api/schema'
import { QueryError } from '@/components/query-error'
import { Skeleton } from '@/components/ui/skeleton'
import { StatusBadge } from '@/features/patients/components/status-badge'
import { patientListQuery, patientStatsQuery } from '@/features/patients/queries'
import { patientSearchDefaults, type PatientSearch } from '@/features/patients/search'
import { PatientAvatar } from '@/features/patients/components/patient-avatar'
import { formatDate, formatRelativeDate, pluralize } from '@/lib/format'

import { StatusChart } from './status-chart'

/** The same views the patient list offers, so "View all" opens exactly this list. */
// Oldest visit first: a critical patient nobody has seen lately is the one to call.
const CRITICAL_VIEW: PatientSearch = {
  ...patientSearchDefaults,
  status: ['critical'],
  sort: 'last_visit',
  order: 'asc',
}
// Critical patients already lead the page, so this list leaves them out.
const RECENT_VIEW: PatientSearch = {
  ...patientSearchDefaults,
  status: ['active', 'inactive'],
  sort: 'last_visit',
  order: 'desc',
}
const PREVIEW_ROWS = 6

/**
 * The home page answers the question staff open the app with: who needs
 * attention first? Critical patients lead, longest unseen at the top, and the
 * totals come second.
 */
export function DashboardPage() {
  const stats = useQuery(patientStatsQuery())
  const critical = useQuery(patientListQuery(CRITICAL_VIEW))
  const recent = useQuery(patientListQuery(RECENT_VIEW))

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="sr-only">Dashboard</h1>
        <p className="tabular min-h-7 text-lg">
          {stats.isSuccess && (
            <>
              <span className="font-bold">{pluralize(stats.data.total, 'patient')}</span> in the
              practice, <span className="font-bold">{stats.data.seen_last_30_days}</span> seen in
              the last 30 days.
            </>
          )}
        </p>
      </div>

      {/* One column that can shrink, so a long name is cut off and never widens the page. */}
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <PatientPanel
          title="Needs attention"
          emptyMessage="No patients have critical status."
          query={critical}
          viewAll={CRITICAL_VIEW}
          viewAllLabel="View all critical patients"
        />

        <div className="flex flex-col gap-5">
          <section
            aria-labelledby="status-heading"
            className="rounded-lg border bg-card p-4 sm:p-5"
          >
            <h2 id="status-heading" className="text-base font-bold">
              Patients by status
            </h2>
            <div className="mt-4">
              {stats.isPending && <Skeleton className="h-28 w-full" />}
              {stats.isError && (
                <QueryError
                  title="The totals didn't load"
                  error={stats.error}
                  onRetry={() => void stats.refetch()}
                />
              )}
              {stats.isSuccess && <StatusChart stats={stats.data} />}
            </div>
          </section>

          <PatientPanel
            title="Recently seen"
            emptyMessage="No visits are on record yet."
            query={recent}
            viewAll={RECENT_VIEW}
            viewAllLabel="View all by last visit"
            showStatus
          />
        </div>
      </div>
    </div>
  )
}

interface PatientPanelProps {
  title: string
  emptyMessage: string
  query: UseQueryResult<PagePatientListItem>
  viewAll: PatientSearch
  viewAllLabel: string
  showStatus?: boolean
}

function PatientPanel({
  title,
  emptyMessage,
  query,
  viewAll,
  viewAllLabel,
  showStatus = false,
}: PatientPanelProps) {
  const headingId = `${title.toLowerCase().replace(/\s+/g, '-')}-heading`
  return (
    <section aria-labelledby={headingId} className="rounded-lg border bg-card p-4 sm:p-5">
      <h2 id={headingId} className="text-base font-bold">
        {title}
      </h2>

      <div className="mt-2">
        {query.isPending && (
          <div
            role="status"
            className="delayed-appear flex flex-col gap-3"
            aria-busy="true"
            aria-label={`Loading ${title}`}
          >
            {Array.from({ length: 4 }, (_, index) => (
              <Skeleton key={index} className="h-9 w-full" />
            ))}
          </div>
        )}

        {query.isError && (
          <QueryError
            title="This list didn't load"
            error={query.error}
            onRetry={() => void query.refetch()}
          />
        )}

        {query.isSuccess && query.data.items.length === 0 && (
          <p className="text-sm text-muted-foreground">{emptyMessage}</p>
        )}

        {query.isSuccess && query.data.items.length > 0 && (
          <>
            <ul className="flex flex-col">
              {query.data.items.slice(0, PREVIEW_ROWS).map((patient) => (
                <li
                  key={patient.id}
                  className="relative -mx-2 rounded-md px-2 transition-colors hover:bg-muted"
                >
                  <div className="flex items-center gap-3 py-2">
                    <PatientAvatar patient={patient} size="md" />
                    <div className="min-w-0 flex-1">
                      <Link
                        to="/patients/$patientId"
                        params={{ patientId: patient.id }}
                        title={patient.name}
                        className="block truncate text-sm font-semibold outline-none after:absolute after:inset-0 after:rounded-md focus-visible:after:ring-2 focus-visible:after:ring-ring/80"
                      >
                        {patient.name}
                      </Link>
                      <div className="tabular text-xs text-muted-foreground">
                        {patient.mrn}, age {patient.age}
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-3">
                      {showStatus && <StatusBadge status={patient.status} />}
                      <span
                        className="tabular text-sm text-muted-foreground"
                        title={patient.last_visit ? formatDate(patient.last_visit) : undefined}
                      >
                        {patient.last_visit
                          ? `Seen ${formatRelativeDate(patient.last_visit).toLowerCase()}`
                          : 'Never seen'}
                      </span>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
            {query.data.total > PREVIEW_ROWS && (
              <Link
                to="/patients"
                search={viewAll}
                className="mt-3 inline-block rounded-sm text-sm font-semibold text-primary underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring/80"
              >
                {viewAllLabel} ({query.data.total})
              </Link>
            )}
          </>
        )}
      </div>
    </section>
  )
}
