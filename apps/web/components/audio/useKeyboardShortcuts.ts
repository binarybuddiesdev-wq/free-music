'use client'
import { useEffect, type RefObject } from 'react'
import { usePlayerStore } from '@/stores/player.store'
import { useQueueStore } from '@/stores/queue.store'

const INTERACTIVE_TAGS = new Set(['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON', 'A'])
const INTERACTIVE_ROLES = new Set(['button', 'slider', 'menuitem', 'option', 'tab', 'switch', 'checkbox', 'radio', 'textbox'])

/** True when the focused element handles keys itself (form fields, buttons, sliders…): shortcuts must stay out of the way. */
export function isInteractiveTarget(target: HTMLElement): boolean {
  if (INTERACTIVE_TAGS.has(target.tagName) || target.isContentEditable) return true
  const role = target.getAttribute?.('role')
  return role !== null && role !== undefined && INTERACTIVE_ROLES.has(role)
}

const SEEK_SMALL = 5
const SEEK_LARGE = 10
const VOLUME_STEP = 0.05

/** Global player shortcuts. Registered once; every key press reads the latest state on demand. */
export function useKeyboardShortcuts(audioRef: RefObject<HTMLAudioElement | null>) {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // `defaultPrevented`: a focused widget (e.g. the progress slider) already handled this key
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return
      const target = e.target as HTMLElement | null
      if (target && isInteractiveTarget(target)) return

      const player = usePlayerStore.getState()
      const queue = useQueueStore.getState()
      const now = audioRef.current?.currentTime ?? player.progress
      const key = e.key.toLowerCase()
      const seekBy = (delta: number) => player.seek(Math.min(player.duration, Math.max(0, now + delta)))

      if (e.code === 'Space' || key === 'k') player.togglePlay()
      else if (key === 'j') seekBy(-SEEK_LARGE)
      else if (key === 'l') seekBy(SEEK_LARGE)
      else if (e.key === 'ArrowLeft') seekBy(-SEEK_SMALL)
      else if (e.key === 'ArrowRight') seekBy(SEEK_SMALL)
      else if (e.key === 'ArrowUp') player.setVolume(Math.min(1, player.volume + VOLUME_STEP))
      else if (e.key === 'ArrowDown') player.setVolume(Math.max(0, player.volume - VOLUME_STEP))
      else if (key === 'm') player.toggleMute()
      else if (e.shiftKey && key === 'n') player.next()
      else if (e.shiftKey && key === 'p') player.prev()
      else if (key === 's') queue.toggleShuffle()
      else if (key === 'r') queue.toggleRepeat()
      else if (e.key === 'Escape' && player.isExpanded) player.setExpanded(false)
      else return

      e.preventDefault()
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [audioRef])
}
