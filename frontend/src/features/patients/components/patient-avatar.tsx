import { cn } from 'cn'
import type { CSSProperties } from 'react'

/**
 * Three cool hues. Red, teal and violet are left out, because those mean a
 * patient's status everywhere else on the page.
 */
const HUES = [205, 235, 95]

const SIZES = {
  sm: 'size-7 text-[0.6875rem]',
  md: 'size-9 text-xs',
  lg: 'size-14 text-lg',
}

function initials(person: { first_name: string; last_name: string }): string {
  return `${person.first_name.charAt(0)}${person.last_name.charAt(0)}`.toUpperCase()
}

function hueFor(name: string): number {
  let hash = 0
  for (const character of name) hash = (hash * 31 + character.charCodeAt(0)) >>> 0
  return HUES[hash % HUES.length]!
}

interface PatientAvatarProps {
  patient: { first_name: string; last_name: string }
  size?: keyof typeof SIZES
  className?: string
}

/**
 * Initials on a tint derived from the name. It gives each row a visual anchor
 * without a photo, which this app does not store. It is decorative: the name is
 * always printed next to it, so it is hidden from screen readers.
 */
export function PatientAvatar({ patient, size = 'sm', className }: PatientAvatarProps) {
  const hue = hueFor(`${patient.first_name} ${patient.last_name}`)
  return (
    <span
      aria-hidden="true"
      style={{ '--avatar-hue': hue } as CSSProperties}
      className={cn(
        'avatar-tint inline-grid shrink-0 place-items-center rounded-full font-semibold select-none',
        SIZES[size],
        className,
      )}
    >
      {initials(patient)}
    </span>
  )
}
