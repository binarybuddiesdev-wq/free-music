import { useEffect } from 'react'
import { usePlayer } from '@/stores/player'

/** Keys that act on playback. Typing in a field, or pressing Space on a focused control, is left alone. */
export function useShortcuts(): void {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return
      if (t && (t.closest('input, textarea, select, [contenteditable="true"]') || (e.key === ' ' && t.closest('button, a, [role="slider"]')))) return
      const s = usePlayer.getState()
      const key = e.key.toLowerCase()
      if (e.key === ' ') { e.preventDefault(); s.toggle() }
      else if (e.key === 'ArrowRight') s.seek(Math.min(s.duration || Infinity, s.progress + 5))
      else if (e.key === 'ArrowLeft') s.seek(Math.max(0, s.progress - 5))
      else if (key === 'n') s.next(true)
      else if (key === 'p') s.prev()
      else if (key === 's') s.toggleShuffle()
      else if (key === 'r') s.cycleRepeat()
      else if (key === 'l') s.setExpanded(!s.expanded)
      else if (key === 'q') s.setQueueOpen(!s.queueOpen)
      else if (e.key === 'Escape' && (s.expanded || s.queueOpen)) { s.setQueueOpen(false); if (!s.queueOpen) s.setExpanded(false) }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
}
