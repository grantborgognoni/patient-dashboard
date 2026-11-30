import type { PagePatientListItem, PatientListItem, PatientRead, PatientStats } from '@/api/schema'

export function listItem(overrides: Partial<PatientListItem> = {}): PatientListItem {
  const item = {
    id: '11111111-1111-4111-8111-111111111111',
    mrn: 'MRN-100001',
    first_name: 'Maria',
    last_name: 'Alvarez',
    date_of_birth: '1972-03-14',
    age: 54,
    status: 'active' as const,
    last_visit: '2026-10-01',
    ...overrides,
  }
  // The API derives `name` from the two parts, so the fixture does too.
  return { ...item, name: overrides.name ?? `${item.first_name} ${item.last_name}` }
}

export function page(items: PatientListItem[], total = items.length): PagePatientListItem {
  return { items, total, page: 1, page_size: 20, pages: Math.max(1, Math.ceil(total / 20)) }
}

export function patient(overrides: Partial<PatientRead> = {}): PatientRead {
  return {
    ...listItem(),
    email: 'maria.alvarez@example.com',
    phone: '(901) 555-0142',
    address_line1: '12 Maple Street',
    address_line2: null,
    city: 'Memphis',
    state: 'TN',
    postal_code: '38104',
    blood_type: 'O+',
    allergies: ['Penicillin'],
    conditions: ['Hypertension'],
    created_at: '2026-01-05T15:00:00Z',
    updated_at: '2026-01-05T15:00:00Z',
    ...overrides,
  }
}

export const stats: PatientStats = {
  total: 3,
  by_status: { active: 2, inactive: 0, critical: 1 },
  seen_last_30_days: 1,
}
