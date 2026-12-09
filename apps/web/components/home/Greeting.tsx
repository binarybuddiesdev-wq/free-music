'use client'
import { useMemo } from 'react'

export function Greeting() {
  const greeting = useMemo(() => {
    const h = new Date().getHours()
    if (h < 12) return 'Good morning'
    if (h < 17) return 'Good afternoon'
    return 'Good evening'
  }, [])

  return (
    <div style={{ marginBottom: 24 }}>
      <h1 className="hero-title" style={{ fontSize: '1.75rem', fontWeight: 700, color: 'var(--text-primary)', marginBottom: 4, letterSpacing: '-0.3px' }}>{greeting}</h1>
      <p style={{ color: 'var(--text-secondary)', fontSize: '0.875rem' }}>Music picked for you</p>
    </div>
  )
}
