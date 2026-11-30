import type { PatientStatus } from '@/api/schema'

/** How each status reads and looks, defined once for badges, filters and the chart. */
export const STATUS_META: Record<
  PatientStatus,
  { label: string; description: string; badge: string; bar: string }
> = {
  critical: {
    label: 'Critical',
    description: 'Needs urgent follow-up',
    badge: 'bg-critical-surface text-critical',
    bar: 'bg-chart-critical',
  },
  active: {
    label: 'Active',
    description: 'In ongoing care',
    badge: 'bg-active-surface text-active',
    bar: 'bg-chart-active',
  },
  inactive: {
    label: 'Inactive',
    description: 'Not seen in over a year',
    badge: 'bg-inactive-surface text-inactive',
    bar: 'bg-chart-inactive',
  },
}

/** Display order: most urgent first. */
export const STATUS_ORDER: PatientStatus[] = ['critical', 'active', 'inactive']
