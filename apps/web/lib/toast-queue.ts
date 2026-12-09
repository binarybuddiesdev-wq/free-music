/**
 * Toast list rules: identical messages collapse into one (a failing queue must not stack ten
 * "Failed to play" toasts) and the stack is capped.
 *
 * Pure module: no imports (unit-tested with node --test).
 */
export interface ToastEntry {
  id: number
  message: string
  /** Label of the action button, when the toast has one */
  actionLabel?: string
  /** How many times this message was raised while visible */
  count: number
}

export interface PushResult {
  list: ToastEntry[]
  /** Id of the entry that now represents the message (a new one or the existing duplicate) */
  id: number
  /** True when an existing entry absorbed the message: restart its timer instead of adding one */
  deduped: boolean
}

export const MAX_VISIBLE_TOASTS = 3

export function pushToast(
  list: ToastEntry[],
  message: string,
  id: number,
  actionLabel?: string,
  max = MAX_VISIBLE_TOASTS
): PushResult {
  const existing = list.find((t) => t.message === message && t.actionLabel === actionLabel)
  if (existing) {
    return {
      list: list.map((t) => (t.id === existing.id ? { ...t, count: t.count + 1 } : t)),
      id: existing.id,
      deduped: true,
    }
  }
  const next = [...list, { id, message, actionLabel, count: 1 }]
  return { list: next.length > max ? next.slice(next.length - max) : next, id, deduped: false }
}

export function removeToast(list: ToastEntry[], id: number): ToastEntry[] {
  return list.filter((t) => t.id !== id)
}
