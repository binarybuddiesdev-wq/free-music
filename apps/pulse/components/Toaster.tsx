'use client'
import { useToasts } from '@/stores/toast'

/** Transient messages, announced politely to screen readers. */
export function Toaster() {
  const toasts = useToasts((s) => s.toasts)
  const dismiss = useToasts((s) => s.dismiss)
  return (
    <div className="toaster" role="status" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className="toast">
          <span>{t.message}</span>
          {t.actionLabel && <button className="link-btn" onClick={() => { t.onAction?.(); dismiss(t.id) }}>{t.actionLabel}</button>}
        </div>
      ))}
    </div>
  )
}
