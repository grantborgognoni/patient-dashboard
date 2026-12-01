import { MagnifyingGlassIcon } from '@phosphor-icons/react'
import { useRouterState } from '@tanstack/react-router'
import { lazy, Suspense, useCallback, useEffect, useState } from 'react'

import { Button } from '@/components/ui/button'
import { Kbd } from '@/components/ui/kbd'
import { useHotkey } from '@/hooks/use-hotkey'

// The dialog and its search library stay out of the first page load. They are
// fetched a moment after the app is idle, so the palette is ready before the
// first Command+K and no keystroke typed right after it is lost.
const loadDialog = () => import('./command-palette-dialog')
const CommandPaletteDialog = lazy(loadDialog)

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)

/**
 * Jump to any patient from any page: press Command+K (Control+K on Windows),
 * type a name or record number, press Enter. "/" also opens it, except on the
 * patient list, where "/" focuses the list's own search box.
 */
export function CommandPalette() {
  const [open, setOpen] = useState(false)
  // Mount the dialog on first use and keep it mounted, so closing can animate.
  const [used, setUsed] = useState(false)
  const onList = useRouterState({ select: (state) => state.location.pathname === '/patients' })

  useEffect(() => {
    const timer = setTimeout(() => void loadDialog(), 1500)
    return () => clearTimeout(timer)
  }, [])

  const show = useCallback(() => {
    setUsed(true)
    setOpen(true)
  }, [])

  useHotkey(
    'k',
    useCallback(() => {
      setUsed(true)
      setOpen((current) => !current)
    }, []),
    { withModifier: true },
  )
  useHotkey(
    '/',
    useCallback(() => {
      if (!onList) show()
    }, [onList, show]),
  )

  return (
    <>
      <Button
        variant="outline"
        className="hidden w-60 justify-between font-normal text-muted-foreground md:flex"
        onClick={show}
        onPointerEnter={() => void loadDialog()}
        onFocus={() => void loadDialog()}
      >
        <span className="flex items-center gap-2">
          <MagnifyingGlassIcon aria-hidden="true" />
          Find a patient
        </span>
        <Kbd>{isMac ? '⌘K' : 'Ctrl K'}</Kbd>
      </Button>
      <Button
        variant="ghost"
        size="icon"
        className="md:hidden"
        aria-label="Find a patient"
        onClick={show}
      >
        <MagnifyingGlassIcon />
      </Button>

      {used && (
        <Suspense fallback={null}>
          <CommandPaletteDialog open={open} onOpenChange={setOpen} />
        </Suspense>
      )}
    </>
  )
}
