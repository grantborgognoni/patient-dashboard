import { SquaresFourIcon, UsersThreeIcon } from '@phosphor-icons/react'
import { useQuery } from '@tanstack/react-query'
import { Link, useRouterState } from '@tanstack/react-router'
import { cn } from 'cn'

import type { PatientStatus } from '@/api/schema'
import { patientStatsQuery } from '@/features/patients/queries'
import { STATUS_META, STATUS_ORDER } from '@/features/patients/status'

const linkClass =
  'flex h-9 items-center justify-between gap-2 rounded-md px-2.5 text-sm text-muted-foreground outline-none transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/80'
const activeClass = 'bg-accent font-semibold text-foreground'

/**
 * Sidebar content, shared by the desktop sidebar and the phone drawer.
 *
 * The status links are saved views of the patient list. Exactly one item is
 * highlighted: the most specific one that matches the current page.
 */
export function SidebarNav({ onNavigate }: { onNavigate?: () => void }) {
  const stats = useQuery(patientStatsQuery())
  const location = useRouterState({ select: (state) => state.location })

  const statusFilter = (location.search as { status?: PatientStatus[] }).status ?? []
  const onList = location.pathname === '/patients'
  const savedView = onList && statusFilter.length === 1 ? statusFilter[0] : null
  const onPatients = location.pathname.startsWith('/patients') && !savedView

  return (
    <nav aria-label="Main" className="flex flex-col gap-6">
      <ul className="flex flex-col gap-0.5">
        <li>
          <Link
            to="/"
            className={cn(linkClass, location.pathname === '/' && activeClass)}
            aria-current={location.pathname === '/' ? 'page' : undefined}
            onClick={onNavigate}
          >
            <span className="flex items-center gap-2.5">
              <SquaresFourIcon className="size-4.5" aria-hidden="true" />
              Dashboard
            </span>
          </Link>
        </li>
        <li>
          <Link
            to="/patients"
            className={cn(linkClass, onPatients && activeClass)}
            aria-current={onPatients ? 'page' : undefined}
            onClick={onNavigate}
          >
            <span className="flex items-center gap-2.5">
              <UsersThreeIcon className="size-4.5" aria-hidden="true" />
              Patients
            </span>
            {stats.isSuccess && <span className="tabular text-xs">{stats.data.total}</span>}
          </Link>
        </li>
      </ul>

      <div>
        <h2 className="px-2.5 pb-1.5 text-xs font-medium text-muted-foreground">By status</h2>
        <ul className="flex flex-col gap-0.5">
          {STATUS_ORDER.map((status) => (
            <li key={status}>
              <Link
                to="/patients"
                search={{ status: [status] }}
                className={cn(linkClass, savedView === status && activeClass)}
                aria-current={savedView === status ? 'page' : undefined}
                onClick={onNavigate}
              >
                <span className="flex items-center gap-2.5">
                  <span
                    aria-hidden="true"
                    className={cn('mx-1 size-2.5 rounded-xs', STATUS_META[status].bar)}
                  />
                  {STATUS_META[status].label}
                </span>
                {stats.isSuccess && (
                  <span className="tabular text-xs">{stats.data.by_status[status] ?? 0}</span>
                )}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </nav>
  )
}
