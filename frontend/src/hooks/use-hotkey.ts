import { useEffect } from 'react'

interface HotkeyOptions {
  /** Require Command on macOS or Control elsewhere. */
  withModifier?: boolean
}

function isTyping(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  return target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)
}

/**
 * Run `handler` when `key` is pressed anywhere on the page.
 *
 * A plain key such as "/" is ignored while the person is typing in a field, so
 * it never steals a character. A key with a modifier always fires.
 */
export function useHotkey(
  key: string,
  handler: () => void,
  { withModifier = false }: HotkeyOptions = {},
) {
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key.toLowerCase() !== key.toLowerCase()) return
      const hasModifier = event.metaKey || event.ctrlKey
      if (withModifier !== hasModifier) return
      if (!withModifier && isTyping(event.target)) return
      event.preventDefault()
      handler()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [key, handler, withModifier])
}
