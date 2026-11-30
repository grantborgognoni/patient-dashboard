import { Link } from '@tanstack/react-router'
import { cn } from 'cn'
import { ArrowDownIcon, ArrowUpIcon, ChevronsUpDownIcon } from 'lucide-react'
import { memo } from 'react'

import type { PatientListItem, PatientSort, SortOrder } from '@/api/schema'
import { Button } from '@/components/ui/button'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { formatDate, fullName } from '@/lib/format'

import { StatusBadge } from './status-badge'

interface PatientTableProps {
  patients: PatientListItem[]
  sort: PatientSort
  order: SortOrder
  onSortChange: (sort: PatientSort) => void
}

interface SortableHeadProps {
  column: PatientSort
  label: string
  sort: PatientSort
  order: SortOrder
  onSortChange: (sort: PatientSort) => void
  className?: string
}

function SortableHead({ column, label, sort, order, onSortChange, className }: SortableHeadProps) {
  const isSorted = sort === column
  const Icon = !isSorted ? ChevronsUpDownIcon : order === 'asc' ? ArrowUpIcon : ArrowDownIcon
  return (
    <TableHead
      aria-sort={isSorted ? (order === 'asc' ? 'ascending' : 'descending') : 'none'}
      className={className}
    >
      <Button
        variant="ghost"
        size="sm"
        className={cn('-ml-2.5 text-sm', isSorted ? 'text-foreground' : 'text-muted-foreground')}
        onClick={() => onSortChange(column)}
      >
        {label}
        <Icon aria-hidden="true" className={cn(!isSorted && 'opacity-50')} />
      </Button>
    </TableHead>
  )
}

/**
 * The patient list: a table from the `md` breakpoint up, and stacked cards on a
 * phone, where five columns would force sideways scrolling.
 *
 * Memoized because the toolbar above re-renders on every keystroke, and these
 * rows only change when the server returns a new page.
 */
export const PatientTable = memo(function PatientTable({
  patients,
  sort,
  order,
  onSortChange,
}: PatientTableProps) {
  const headProps = { sort, order, onSortChange }
  return (
    <>
      <div className="hidden overflow-hidden rounded-lg border bg-card md:block">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <SortableHead column="name" label="Patient" className="pl-4" {...headProps} />
              <SortableHead column="age" label="Age" {...headProps} />
              <SortableHead column="last_visit" label="Last visit" {...headProps} />
              <SortableHead column="status" label="Status" {...headProps} />
            </TableRow>
          </TableHeader>
          <TableBody>
            {patients.map((patient) => (
              <TableRow key={patient.id} className="relative">
                <TableCell className="py-2.5 pl-4">
                  {/* The link's ::after covers the row, so the whole row opens the patient. */}
                  <Link
                    to="/patients/$patientId"
                    params={{ patientId: patient.id }}
                    className="font-semibold outline-none after:absolute after:inset-0 hover:underline focus-visible:underline focus-visible:after:ring-3 focus-visible:after:ring-ring/50 focus-visible:after:ring-inset"
                  >
                    {fullName(patient)}
                  </Link>
                  <div className="tabular text-xs text-muted-foreground">{patient.mrn}</div>
                </TableCell>
                <TableCell className="tabular">
                  {patient.age}
                  <span className="ml-2 text-xs text-muted-foreground">
                    born {formatDate(patient.date_of_birth)}
                  </span>
                </TableCell>
                <TableCell
                  className={cn('tabular', !patient.last_visit && 'text-muted-foreground')}
                >
                  {patient.last_visit ? formatDate(patient.last_visit) : 'Never seen'}
                </TableCell>
                <TableCell>
                  <StatusBadge status={patient.status} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <ul className="flex flex-col gap-2 md:hidden">
        {patients.map((patient) => (
          <li key={patient.id} className="relative rounded-lg border bg-card p-3">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <Link
                  to="/patients/$patientId"
                  params={{ patientId: patient.id }}
                  className="font-semibold outline-none after:absolute after:inset-0 after:rounded-lg focus-visible:after:ring-3 focus-visible:after:ring-ring/50"
                >
                  {fullName(patient)}
                </Link>
                <div className="tabular text-xs text-muted-foreground">{patient.mrn}</div>
              </div>
              <StatusBadge status={patient.status} />
            </div>
            <dl className="tabular mt-2 grid grid-cols-2 gap-x-3 text-sm">
              <div>
                <dt className="text-xs text-muted-foreground">Age</dt>
                <dd>{patient.age}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Last visit</dt>
                <dd>{patient.last_visit ? formatDate(patient.last_visit) : 'Never seen'}</dd>
              </div>
            </dl>
          </li>
        ))}
      </ul>
    </>
  )
})
