import { cn } from 'cn'

import type { PatientStatus } from '@/api/schema'

import { STATUS_META } from '../status'

/**
 * Status is always a word, never a color alone, so it reads without color vision.
 *
 * Only Critical is filled. In a list where most patients are Active, a filled
 * Active badge on every row would outweigh the few that need attention.
 */
export function StatusBadge({ status, className }: { status: PatientStatus; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex h-6 shrink-0 items-center rounded-sm border px-2 text-xs font-semibold',
        STATUS_META[status].badge,
        className,
      )}
    >
      {STATUS_META[status].label}
    </span>
  )
}
