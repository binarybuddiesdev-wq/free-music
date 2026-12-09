import { flushSync } from 'react-dom'
import { usePlayerStore } from '@/stores/player.store'
import { withViewTransition } from '@/lib/view-transition'

export function supportsViewTransition(): boolean {
  return typeof document !== 'undefined' && typeof (document as Document & { startViewTransition?: unknown }).startViewTransition === 'function'
}

/** Expands/collapses the player; the artwork morphs between the mini thumbnail and the cover when the browser can. */
export function setExpandedAnimated(expanded: boolean): void {
  if (typeof document === 'undefined') return
  withViewTransition(
    () => usePlayerStore.getState().setExpanded(expanded),
    document as Document & { startViewTransition?: (update: () => void) => unknown },
    flushSync,
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}
