import { XIcon } from '@phosphor-icons/react'
import { cn } from 'cn'
import { useState, type KeyboardEvent } from 'react'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

interface TagInputProps {
  id: string
  value: string[]
  onChange: (value: string[]) => void
  placeholder?: string
  /** Names the kind of entry for screen readers, such as "allergies". */
  itemLabel: string
  'aria-invalid'?: boolean
  'aria-describedby'?: string
}

/**
 * A list of short text entries. Enter or a comma adds one.
 *
 * Backspace in an empty box takes two presses to remove an entry: the first
 * marks the last one, the second deletes it. One stray keypress can't erase an
 * allergy.
 */
export function TagInput({ id, value, onChange, placeholder, itemLabel, ...aria }: TagInputProps) {
  const [draft, setDraft] = useState('')
  const [lastIsMarked, setLastIsMarked] = useState(false)
  const [duplicate, setDuplicate] = useState<string | null>(null)

  function commit() {
    const entry = draft.trim().replace(/,+$/, '').trim()
    setDraft('')
    if (!entry) return
    // The server also removes duplicates. Saying so here explains why nothing was added.
    if (value.some((existing) => existing.toLowerCase() === entry.toLowerCase())) {
      setDuplicate(entry)
      return
    }
    setDuplicate(null)
    onChange([...value, entry])
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Enter' || event.key === ',') {
      event.preventDefault()
      commit()
    } else if (event.key === 'Backspace' && draft === '' && value.length > 0) {
      if (lastIsMarked) onChange(value.slice(0, -1))
      setLastIsMarked(!lastIsMarked)
      return
    }
    setLastIsMarked(false)
  }

  return (
    <div className="flex flex-col gap-2">
      {value.length > 0 && (
        <ul className="flex flex-wrap gap-1.5" aria-label={`Added: ${itemLabel}`}>
          {value.map((entry, index) => (
            <li
              key={entry}
              className={cn(
                'inline-flex max-w-full items-center gap-0.5 rounded-sm bg-muted py-0.5 pr-0.5 pl-2 text-sm transition-colors',
                lastIsMarked && index === value.length - 1 && 'bg-destructive/15 text-destructive',
              )}
            >
              {/* A long entry with no spaces wraps inside the chip and never widens the form. */}
              <span className="min-w-0 wrap-anywhere">{entry}</span>
              <Button
                variant="ghost"
                size="icon-xs"
                aria-label={`Remove ${entry}`}
                onClick={() => onChange(value.filter((item) => item !== entry))}
              >
                <XIcon />
              </Button>
            </li>
          ))}
        </ul>
      )}
      <Input
        id={id}
        value={draft}
        placeholder={placeholder}
        onChange={(event) => {
          setDraft(event.target.value)
          setDuplicate(null)
        }}
        onKeyDown={handleKeyDown}
        // A typed entry still counts when the person tabs away without pressing Enter.
        onBlur={() => {
          commit()
          setLastIsMarked(false)
        }}
        {...aria}
      />
      <p aria-live="polite" className="text-xs text-muted-foreground empty:hidden">
        {lastIsMarked
          ? `Press Backspace again to remove ${value.at(-1)}.`
          : duplicate && `${duplicate} is already added.`}
      </p>
    </div>
  )
}
