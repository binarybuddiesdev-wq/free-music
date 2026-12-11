'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { BarChart3, Home, Library, Search, Settings } from 'lucide-react'

const ITEMS = [
  { href: '/', label: 'Home', icon: Home },
  { href: '/search', label: 'Search', icon: Search },
  { href: '/library', label: 'Library', icon: Library },
  { href: '/replay', label: 'Replay', icon: BarChart3 },
  { href: '/settings', label: 'Settings', icon: Settings },
] as const

/** Vertical icon rail on desktop, bottom tab bar on phones. */
export function Rail() {
  const path = usePathname()
  return (
    <nav className="rail" aria-label="Main">
      <Link href="/" className="rail-logo" aria-label="Pulse home"><span /></Link>
      {ITEMS.map(({ href, label, icon: Icon }) => {
        const active = href === '/' ? path === '/' : path.startsWith(href)
        return (
          <Link key={href} href={href} className={`rail-link${active ? ' is-active' : ''}`} aria-current={active ? 'page' : undefined} data-tip={label}>
            <Icon size={22} strokeWidth={active ? 2.3 : 1.9} aria-hidden="true" />
            <span>{label}</span>
          </Link>
        )
      })}
    </nav>
  )
}
