'use client'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useState } from 'react'
import { usePlayerStore } from '@/stores/player.store'

const NAV = [
  { href: '/', label: 'Home' },
  { href: '/explore', label: 'Explore' },
  { href: '/library', label: 'Library' },
  { href: '/settings', label: 'Settings' },
]

/**
 * Marquee interface chrome: a scrolling ticker with search along the top and a vertical, poster-style
 * navigation rail on the left. Always mounted, shown only for html[data-ui="marquee"] (marquee.css).
 */
export function MarqueeShell() {
  const pathname = usePathname()
  const router = useRouter()
  const [query, setQuery] = useState('')
  const title = usePlayerStore((s) => s.currentSong?.title)
  const artist = usePlayerStore((s) => s.currentSong?.artist)

  const line = title ? `NOW PLAYING  ✦  ${title}  —  ${artist ?? ''}  ✦  ` : 'FREE MUSIC  ✦  NO ADS  ✦  NO LIMITS  ✦  JUST SONGS  ✦  '

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const q = query.trim()
    if (q) router.push(`/search?q=${encodeURIComponent(q)}`)
  }

  return (
    <div className="mq-shell">
      <header className="mq-ticker">
        <Link href="/" className="mq-brand" aria-label="Free Music home">FREE<b>/</b>MUSIC</Link>
        <div className="mq-ticker-track" aria-hidden="true">
          <div className="mq-ticker-run">
            {[0, 1].map((i) => <span key={i}>{line.repeat(6)}</span>)}
          </div>
        </div>
        <form className="mq-search" role="search" onSubmit={submit}>
          <label className="sr-only" htmlFor="mq-q">Search songs, albums, artists</label>
          <input id="mq-q" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="SEARCH" autoComplete="off" />
          <button type="submit" aria-label="Search">↵</button>
        </form>
      </header>
      <nav className="mq-rail" aria-label="Main">
        {NAV.map(({ href, label }) => {
          const active = pathname === href
          return (
            <Link key={href} href={href} aria-current={active ? 'page' : undefined} className="mq-rail-link">
              <span>{label}</span>
            </Link>
          )
        })}
      </nav>
    </div>
  )
}
