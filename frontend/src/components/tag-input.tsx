import { XIcon } from 'lucide-react'
import { useState, type KeyboardEvent } from 'react'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

interface TagInputProps {
  id: string
  value: string[]
  onChange: (value: string[]) => void
  placeholder?: string
  /** Names the kind of entry for screen readers, such as "allergy". */
  itemLabel: string
  'aria-invalid'?: boolean
  'aria-describedby'?: string
}

/** A list of short text entries. Enter or a comma adds one, and Backspace removes the last. */
export function TagInput({ id, value, onChange, placeholder, itemLabel, ...aria }: TagInputProps) {
  const [draft, setDraft] = useState('')

  function commit() {
    const entry = draft.trim().replace(/,+$/, '').trim()
    setDraft('')
    if (!entry) return
    // The server also removes duplicates. Doing it here avoids showing one twice.
    if (value.some((existing) => existing.toLowerCase() === entry.toLowerCase())) return
    onChange([...value, entry])
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Enter' || event.key === ',') {
      event.preventDefault()
      commit()
    } else if (event.key === 'Backspace' && draft === '' && value.length > 0) {
      onChange(value.slice(0, -1))
    }
  }

  return (
    <div className="flex flex-col gap-2">
      {value.length > 0 && (
        <ul className="flex flex-wrap gap-1.5" aria-label={`Added: ${itemLabel}`}>
          {value.map((entry) => (
            <li
              key={entry}
              className="inline-flex items-center gap-0.5 rounded-sm bg-secondary py-0.5 pr-0.5 pl-2 text-sm"
            >
              {entry}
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
        onChange={(event) => setDraft(event.target.value)}
        onKeyDown={handleKeyDown}
        // A typed entry still counts when the person tabs away without pressing Enter.
        onBlur={commit}
        {...aria}
      />
    </div>
  )
}
