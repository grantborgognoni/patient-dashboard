import type { PatientStatus } from '@/api/schema'

/** How each status reads and looks, defined once for badges, filters and the chart. */
export const STATUS_META: Record<
  PatientStatus,
  { label: string; description: string; badge: string; bar: string }
> = {
  critical: {
    label: 'Critical',
    description: 'Needs urgent follow-up',
    badge: 'border-transparent bg-critical-surface text-critical',
    bar: 'bg-chart-critical',
  },
  active: {
    label: 'Active',
    description: 'In ongoing care',
    badge: 'border-border text-active',
    bar: 'bg-chart-active',
  },
  inactive: {
    label: 'Inactive',
    description: 'Not seen in over a year',
    badge: 'border-border text-inactive',
    bar: 'bg-chart-inactive',
  },
}

/**
 * Display order: most urgent first. It is the order of `STATUS_META`, so a new
 * status can't be left out of the filters or the chart.
 */
export const STATUS_ORDER = Object.keys(STATUS_META) as PatientStatus[]
