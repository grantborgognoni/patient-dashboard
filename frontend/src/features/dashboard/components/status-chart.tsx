import { Link } from '@tanstack/react-router'

import type { PatientStats } from '@/api/schema'
import { STATUS_META, STATUS_ORDER } from '@/features/patients/status'

/**
 * Share of patients in each status, as one segmented bar.
 *
 * Three parts of one whole read faster as a single bar than as a pie. The
 * legend below doubles as the data table: it gives each count and share in
 * text, so nothing depends on telling the colors apart.
 */
export function StatusChart({ stats }: { stats: PatientStats }) {
  const total = stats.total
  const rows = STATUS_ORDER.map((status) => {
    const count = stats.by_status[status] ?? 0
    return { status, count, share: total > 0 ? count / total : 0 }
  })

  return (
    <div>
      <div
        role="img"
        aria-label={`Patients by status: ${rows
          .map((row) => `${row.count} ${STATUS_META[row.status].label.toLowerCase()}`)
          .join(', ')}`}
        className="animate-grow-in flex h-2.5 gap-0.5"
      >
        {rows
          .filter((row) => row.count > 0)
          .map((row) => (
            <div
              key={row.status}
              title={`${STATUS_META[row.status].label}: ${row.count} (${formatShare(row.share)})`}
              className={`${STATUS_META[row.status].bar} min-w-1 first:rounded-l-full last:rounded-r-full`}
              style={{ flexGrow: row.count, flexBasis: 0 }}
            />
          ))}
      </div>

      <ul className="mt-3 flex flex-col">
        {rows.map((row) => (
          <li key={row.status} className="border-t first:border-t-0">
            <Link
              to="/patients"
              search={{ status: [row.status] }}
              className="tabular -mx-2 flex items-center gap-2.5 rounded-md px-2 py-2 text-sm transition-colors outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring/80"
            >
              <span
                aria-hidden="true"
                className={`size-2.5 rounded-xs ${STATUS_META[row.status].bar}`}
              />
              <span className="font-semibold">{STATUS_META[row.status].label}</span>
              <span className="hidden text-muted-foreground sm:inline">
                {STATUS_META[row.status].description}
              </span>
              <span className="ml-auto font-semibold">{row.count}</span>
              <span className="w-11 text-right text-muted-foreground">
                {formatShare(row.share)}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}

function formatShare(share: number): string {
  return `${Math.round(share * 100)}%`
}
