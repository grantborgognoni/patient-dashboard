import { CheckIcon, CopyIcon } from '@phosphor-icons/react'
import { cn } from 'cn'
import { useEffect, useState } from 'react'

import { Button } from '@/components/ui/button'

interface CopyButtonProps {
  /** The text to put on the clipboard. */
  value: string
  /** What is being copied, for the accessible name: "record number", "email". */
  label: string
  className?: string
}

const CONFIRMATION_MS = 1500

/**
 * Copies a value to the clipboard. Staff paste record numbers and phone numbers
 * into other systems all day.
 *
 * On a device with a pointer it stays out of the way until its row is hovered or
 * it has keyboard focus. Put it inside an element with the `group` class. On a
 * touch screen, where there is no hover, it is always visible.
 */
export function CopyButton({ value, label, className }: CopyButtonProps) {
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!copied) return
    const timer = setTimeout(() => setCopied(false), CONFIRMATION_MS)
    return () => clearTimeout(timer)
  }, [copied])

  async function copy() {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(true)
    } catch {
      // The clipboard is blocked (an insecure origin, or a denied permission).
      // The value is still on screen to select by hand, so stay quiet.
    }
  }

  return (
    <span className={cn('inline-flex shrink-0 items-center gap-1', className)}>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={`Copy ${label}`}
        className={cn(
          'text-muted-foreground transition-opacity focus-visible:opacity-100 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100',
          copied && 'text-active opacity-100!',
        )}
        onClick={() => void copy()}
      >
        {copied ? <CheckIcon weight="bold" /> : <CopyIcon />}
      </Button>
      {/* The word confirms it for the eye, and the live region for a screen reader. */}
      <span aria-live="polite" className="text-xs font-normal text-muted-foreground">
        {copied ? 'Copied' : ''}
      </span>
    </span>
  )
}
