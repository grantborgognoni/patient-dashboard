import { cn } from 'cn'

import type { PatientStatus } from '@/api/schema'

import { STATUS_META } from '../status'

/** Status is always a word, never a color alone, so it reads without color vision. */
export function StatusBadge({ status, className }: { status: PatientStatus; className?: string }) {
  const meta = STATUS_META[status]
  return (
    <span
      className={cn(
        'inline-flex h-6 items-center rounded-sm px-2 text-xs font-semibold',
        meta.badge,
        className,
      )}
    >
      {meta.label}
    </span>
  )
}
