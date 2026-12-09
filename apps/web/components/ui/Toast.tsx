'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
import { pushToast, removeToast, type ToastEntry } from '@/lib/toast-queue'

export interface ToastOptions {
  /** Label of an action button (e.g. "Reload", "Undo"); `onAction` runs when it is pressed */
  actionLabel?: string
  onAction?: () => void
  /** How long the toast stays; action toasts default to longer so there is time to press */
  durationMs?: number
}

type ShowToast = (message: string, options?: ToastOptions) => void

let showToastFn: ShowToast | null = null

export function showToast(message: string, options?: ToastOptions) {
  showToastFn?.(message, options)
}

let toastSeq = 0
const DEFAULT_MS = 3000
const ACTION_MS = 8000

export function ToastContainer() {
  const [toasts, setToasts] = useState<ToastEntry[]>([])
  // Mirrors `toasts` so the show function can read the latest list without being recreated
  const listRef = useRef<ToastEntry[]>([])
  const timers = useRef(new Map<number, ReturnType<typeof setTimeout>>())
  const actions = useRef(new Map<number, () => void>())

  const dismiss = useCallback((id: number) => {
    const timer = timers.current.get(id)
    if (timer) clearTimeout(timer)
    timers.current.delete(id)
    actions.current.delete(id)
    listRef.current = removeToast(listRef.current, id)
    setToasts(listRef.current)
  }, [])

  useEffect(() => {
    const timerMap = timers.current
    showToastFn = (message, options) => {
      const result = pushToast(listRef.current, message, ++toastSeq, options?.actionLabel)
      listRef.current = result.list
      setToasts(result.list)
      if (options?.onAction) actions.current.set(result.id, options.onAction)

      // Entries pushed out by the cap must not leave timers behind
      for (const id of [...timerMap.keys()]) {
        if (!result.list.some((t) => t.id === id)) {
          clearTimeout(timerMap.get(id))
          timerMap.delete(id)
          actions.current.delete(id)
        }
      }
      // A repeated message restarts its countdown instead of vanishing mid-read
      const existing = timerMap.get(result.id)
      if (existing) clearTimeout(existing)
      const ms = options?.durationMs ?? (options?.actionLabel ? ACTION_MS : DEFAULT_MS)
      timerMap.set(result.id, setTimeout(() => dismiss(result.id), ms))
    }
    return () => {
      showToastFn = null
      timerMap.forEach((t) => clearTimeout(t))
      timerMap.clear()
    }
  }, [dismiss])

  return (
    <div
      role="status"
      aria-live="polite"
      style={{
        position: 'fixed',
        bottom: 'calc(var(--player-inset) + 16px)',
        left: '50%',
        transform: 'translateX(-50%)',
        zIndex: 300,
        display: 'flex',
        flexDirection: 'column',
        gap: 8,
        pointerEvents: 'none',
        alignItems: 'center',
      }}
    >
      {toasts.map((t) => (
        <div key={t.id} className="toast">
          <span>{t.message}</span>
          {t.count > 1 && <span className="toast-count">×{t.count}</span>}
          {t.actionLabel && (
            <button
              className="toast-action hover-bg"
              onClick={() => {
                actions.current.get(t.id)?.()
                dismiss(t.id)
              }}
            >
              {t.actionLabel}
            </button>
          )}
        </div>
      ))}
    </div>
  )
}
