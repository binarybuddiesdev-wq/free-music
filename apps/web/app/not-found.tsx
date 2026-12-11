import Link from 'next/link'
import { Music2 } from 'lucide-react'

export default function NotFound() {
  return (
    <div
      className="page-enter"
      style={{ minHeight: 'calc(100dvh - var(--player-inset, 0px) - 160px)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 12, textAlign: 'center', padding: 24 }}
    >
      <Music2 size={44} strokeWidth={1.6} aria-hidden="true" style={{ color: 'var(--text-tertiary)' }} />
      <h1 style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--text-primary)', letterSpacing: '-.02em' }}>404 · Page not found</h1>
      <p style={{ maxWidth: 360, fontSize: '0.9375rem', color: 'var(--text-secondary)' }}>
        This page does not exist, or the song or album it pointed to has moved.
      </p>
      <Link href="/" className="act-btn act-primary" style={{ marginTop: 8, textDecoration: 'none' }}>
        Go to Home
      </Link>
    </div>
  )
}
