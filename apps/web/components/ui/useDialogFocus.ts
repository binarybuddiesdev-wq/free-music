'use client'
import { useEffect, type RefObject } from 'react'

const FOCUSABLE = 'a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])'

interface DialogFocusOptions {
  /** Whether Tab must stay inside the panel right now (e.g. only when it covers the whole screen). Default: always. */
  trap?: () => boolean
}

/**
 * Dialog keyboard behaviour while `active`: focus moves into the panel, Tab/Shift+Tab can be kept
 * inside it, and focus returns to the element that had it before the panel opened. This is what
 * makes drawers and menus usable with a keyboard or screen reader.
 */
export function useDialogFocus(ref: RefObject<HTMLElement | null>, active: boolean, { trap = () => true }: DialogFocusOptions = {}) {
  useEffect(() => {
    const container = ref.current
    if (!active || !container) return
    const previouslyFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null

    const focusables = () => Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((el) => el.offsetParent !== null)
    if (!container.contains(document.activeElement)) focusables()[0]?.focus()

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Tab' || !trap()) return
      const items = focusables()
      if (items.length === 0) {
        e.preventDefault()
        return
      }
      const first = items[0]
      const last = items[items.length - 1]
      const current = document.activeElement
      if (e.shiftKey && (current === first || !container.contains(current))) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && (current === last || !container.contains(current))) {
        e.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      // Only restore when focus was inside the panel or lost with it; never steal it back from elsewhere
      if (previouslyFocused?.isConnected && (container.contains(document.activeElement) || document.activeElement === document.body)) {
        previouslyFocused.focus()
      }
    }
  }, [ref, active, trap])
}
