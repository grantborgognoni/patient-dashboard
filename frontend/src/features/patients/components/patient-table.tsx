import { ArrowDownIcon, ArrowUpIcon, CaretUpDownIcon } from '@phosphor-icons/react'
import { Link } from '@tanstack/react-router'
import { cn } from 'cn'
import { memo, type ReactNode } from 'react'

import type { PatientListItem, PatientSort, SortOrder } from '@/api/schema'
import { PatientAvatar } from '@/features/patients/components/patient-avatar'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { formatDate } from '@/lib/format'

import { StatusBadge } from './status-badge'

interface PatientTableProps {
  /** The rows, or `null` while the first page loads. */
  patients: PatientListItem[] | null
  sort: PatientSort
  order: SortOrder
  onSortChange: (sort: PatientSort) => void
  /** Shown in place of the rows when the list is empty. */
  emptyState: ReactNode
}

const SKELETON_ROWS = 10
const headClass = 'h-10 text-xs font-medium text-muted-foreground'

interface SortableHeadProps {
  column: PatientSort
  label: string
  sort: PatientSort
  order: SortOrder
  onSortChange: (sort: PatientSort) => void
  className?: string
  align?: 'left' | 'right'
}

function SortableHead({
  column,
  label,
  sort,
  order,
  onSortChange,
  className,
  align = 'left',
}: SortableHeadProps) {
  const isSorted = sort === column
  const Icon = !isSorted ? CaretUpDownIcon : order === 'asc' ? ArrowUpIcon : ArrowDownIcon
  return (
    <TableHead
      aria-sort={isSorted ? (order === 'asc' ? 'ascending' : 'descending') : 'none'}
      className={cn(headClass, align === 'right' && 'text-right', className)}
    >
      <Button
        variant="ghost"
        size="xs"
        className={cn(
          // As wide as the cell, so the whole header is the target, not only the word.
          'h-8 w-[calc(100%+1rem)] font-medium hover:bg-accent',
          align === 'right' ? '-mr-2 justify-end' : '-ml-2 justify-start',
          isSorted ? 'text-foreground' : 'text-muted-foreground',
        )}
        onClick={() => onSortChange(column)}
      >
        {label}
        <Icon aria-hidden="true" className={cn(!isSorted && 'opacity-50')} />
      </Button>
    </TableHead>
  )
}

/**
 * The patient list: a table from the `md` breakpoint up, and compact cards on a
 * phone, where six columns would force sideways scrolling.
 *
 * The header and the column widths are fixed, so loading, empty and loaded
 * states share one frame and nothing shifts when the rows arrive or a filter
 * changes. Memoized because the toolbar above re-renders on every keystroke,
 * and these rows only change when the server returns a new page.
 */
export const PatientTable = memo(function PatientTable({
  patients,
  sort,
  order,
  onSortChange,
  emptyState,
}: PatientTableProps) {
  const headProps = { sort, order, onSortChange }
  const isLoading = patients === null
  const isEmpty = patients !== null && patients.length === 0

  return (
    <>
      <div className="hidden overflow-hidden rounded-lg border bg-card md:block">
        <Table className="table-fixed">
          <TableHeader>
            <TableRow className="bg-muted hover:bg-muted">
              <SortableHead column="name" label="Name" className="pl-5" {...headProps} />
              <TableHead className={cn(headClass, 'w-36')}>Record number</TableHead>
              <SortableHead
                column="age"
                label="Age"
                align="right"
                className="w-20"
                {...headProps}
              />
              <TableHead className={cn(headClass, 'hidden w-40 pl-8 lg:table-cell')}>
                Date of birth
              </TableHead>
              <SortableHead
                column="last_visit"
                label="Last visit"
                className="w-36"
                {...headProps}
              />
              <SortableHead column="status" label="Status" className="w-28" {...headProps} />
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading &&
              Array.from({ length: SKELETON_ROWS }, (_, index) => (
                <TableRow key={index} className="h-12 hover:bg-transparent">
                  <TableCell className="pl-5">
                    <div className="flex items-center gap-2.5">
                      <Skeleton className="size-7 rounded-full" />
                      <Skeleton className="h-4 w-36" />
                    </div>
                  </TableCell>
                  <TableCell>
                    <Skeleton className="h-4 w-24" />
                  </TableCell>
                  <TableCell>
                    <Skeleton className="ml-auto h-4 w-6" />
                  </TableCell>
                  <TableCell className="hidden pl-8 lg:table-cell">
                    <Skeleton className="h-4 w-24" />
                  </TableCell>
                  <TableCell>
                    <Skeleton className="h-4 w-24" />
                  </TableCell>
                  <TableCell>
                    <Skeleton className="h-6 w-16" />
                  </TableCell>
                </TableRow>
              ))}

            {isEmpty && (
              <TableRow className="hover:bg-transparent">
                <TableCell colSpan={6} className="p-0">
                  {emptyState}
                </TableCell>
              </TableRow>
            )}

            {patients?.map((patient) => (
              <TableRow key={patient.id} data-patient-row className="relative h-12">
                <TableCell className="pl-5">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <PatientAvatar patient={patient} />
                    {/* The link's ::after covers the row, so the whole row opens the patient. */}
                    <Link
                      to="/patients/$patientId"
                      params={{ patientId: patient.id }}
                      className="truncate font-semibold outline-none after:absolute after:inset-0 focus-visible:after:ring-2 focus-visible:after:ring-ring/80 focus-visible:after:ring-inset"
                    >
                      {patient.name}
                    </Link>
                  </div>
                </TableCell>
                <TableCell className="tabular text-muted-foreground">{patient.mrn}</TableCell>
                <TableCell className="tabular text-right">{patient.age}</TableCell>
                <TableCell className="tabular hidden pl-8 text-muted-foreground lg:table-cell">
                  {formatDate(patient.date_of_birth)}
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

      <div className="md:hidden">
        {isLoading && (
          <ul className="overflow-hidden rounded-lg border bg-card">
            {Array.from({ length: 6 }, (_, index) => (
              <li key={index} className="flex items-center gap-3 border-t p-3 first:border-t-0">
                <Skeleton className="size-9 rounded-full" />
                <div className="flex flex-1 flex-col gap-1.5">
                  <Skeleton className="h-4 w-32" />
                  <Skeleton className="h-3 w-44" />
                </div>
              </li>
            ))}
          </ul>
        )}

        {isEmpty && <div className="rounded-lg border bg-card">{emptyState}</div>}

        {patients && patients.length > 0 && (
          <ul className="overflow-hidden rounded-lg border bg-card">
            {patients.map((patient) => (
              <li
                key={patient.id}
                className="relative flex items-center gap-3 border-t p-3 first:border-t-0"
              >
                <PatientAvatar patient={patient} size="md" />
                <div className="min-w-0 flex-1">
                  <Link
                    to="/patients/$patientId"
                    params={{ patientId: patient.id }}
                    className="block truncate font-semibold outline-none after:absolute after:inset-0 focus-visible:after:ring-2 focus-visible:after:ring-ring/80 focus-visible:after:ring-inset"
                  >
                    {patient.name}
                  </Link>
                  <p className="tabular text-xs text-muted-foreground">
                    {patient.mrn}, age {patient.age},{' '}
                    {patient.last_visit ? `seen ${formatDate(patient.last_visit)}` : 'never seen'}
                  </p>
                </div>
                <StatusBadge status={patient.status} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  )
})
