import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { LayoutDashboardIcon, UsersIcon } from 'lucide-react'

import { patientStatsQuery } from '@/features/patients/queries'
import { STATUS_META, STATUS_ORDER } from '@/features/patients/status'

const linkClass =
  'flex items-center justify-between gap-2 rounded-md px-2.5 py-2 text-sm text-muted-foreground outline-none hover:bg-accent hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 data-[status=active]:bg-accent data-[status=active]:font-semibold data-[status=active]:text-foreground'

/**
 * Sidebar content, shared by the desktop sidebar and the phone drawer.
 * The status links are saved views of the patient list: one click opens the
 * list filtered to the patients in that state.
 */
export function SidebarNav({ onNavigate }: { onNavigate?: () => void }) {
  const stats = useQuery(patientStatsQuery())

  return (
    <nav aria-label="Main" className="flex flex-col gap-6">
      <ul className="flex flex-col gap-0.5">
        <li>
          <Link to="/" className={linkClass} activeOptions={{ exact: true }} onClick={onNavigate}>
            <span className="flex items-center gap-2">
              <LayoutDashboardIcon className="size-4" aria-hidden="true" />
              Dashboard
            </span>
          </Link>
        </li>
        <li>
          <Link
            to="/patients"
            className={linkClass}
            activeOptions={{ exact: true, includeSearch: false }}
            onClick={onNavigate}
          >
            <span className="flex items-center gap-2">
              <UsersIcon className="size-4" aria-hidden="true" />
              All patients
            </span>
            {stats.isSuccess && <span className="tabular text-xs">{stats.data.total}</span>}
          </Link>
        </li>
      </ul>

      <div>
        <h2 className="px-2.5 pb-1.5 text-xs font-semibold text-muted-foreground">By status</h2>
        <ul className="flex flex-col gap-0.5">
          {STATUS_ORDER.map((status) => (
            <li key={status}>
              <Link
                to="/patients"
                search={{ status: [status] }}
                className={linkClass}
                activeOptions={{ exact: true, includeSearch: true }}
                onClick={onNavigate}
              >
                {STATUS_META[status].label}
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
