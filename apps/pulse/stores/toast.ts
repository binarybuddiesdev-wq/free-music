'use client'
import { create } from 'zustand'

export interface Toast { id: number; message: string; actionLabel?: string; onAction?: () => void }

interface ToastState {
  toasts: Toast[]
  dismiss: (id: number) => void
}

let nextId = 1
const TOAST_MS = 4200

export const useToasts = create<ToastState>((set) => ({
  toasts: [],
  dismiss: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}))

/** Shows a short message. Identical messages that are still visible collapse into one instead of stacking. */
export function showToast(message: string, options: { actionLabel?: string; onAction?: () => void } = {}): void {
  const existing = useToasts.getState().toasts.find((t) => t.message === message)
  if (existing) return
  const id = nextId++
  useToasts.setState((s) => ({ toasts: [...s.toasts.slice(-2), { id, message, ...options }] }))
  window.setTimeout(() => useToasts.getState().dismiss(id), TOAST_MS)
}
