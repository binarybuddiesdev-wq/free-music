'use client'
import Link from 'next/link'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { useLibraryStore } from '@/stores/library.store'
import { useUIStore } from '@/stores/ui.store'
import { useSettingsStore } from '@/stores/settings.store'
import { LANGUAGES } from '@/lib/languages'
import { Clock, Heart, House, LayoutGrid, ListMusic, PanelLeft, Search, Settings } from 'lucide-react'

const ICONS = {
  home: House,
  browse: LayoutGrid,
  heart: Heart,
  clock: Clock,
  list: ListMusic,
  gear: Settings,
  search: Search,
  panel: PanelLeft,
} as const
type IconName = keyof typeof ICONS
function Icon({ d }: { d: IconName }) {
  const Glyph = ICONS[d]
  return <Glyph size={20} strokeWidth={1.9} aria-hidden="true" />
}

/**
 * Aria interface chrome: a sidebar with search, Library and Playlists groups (and a tab bar on phones).
 * Always mounted, shown only for html[data-ui="aria"] (aria.css).
 */
export function AriaShell() {
  const pathname = usePathname()
  const router = useRouter()
  const params = useSearchParams()
  const tab = params.get('tab')
  const playlists = useLibraryStore((s) => s.playlists)
  const language = useSettingsStore((s) => s.language)
  const setLanguage = useSettingsStore((s) => s.setLanguage)
  const [query, setQuery] = useState(pathname === '/search' ? params.get('q') ?? '' : '')
  const timer = useRef<number | undefined>(undefined)
  const closed = useUIStore((s) => s.ariaSidebarClosed)
  const toggleSidebar = useUIStore((s) => s.toggleAriaSidebar)

  // The attribute drives the layout (CSS variables), so the content, top bar and sidebar all animate together
  useEffect(() => {
    document.documentElement.setAttribute('data-ar-side', closed ? 'closed' : 'open')
  }, [closed])

  // Ctrl/Cmd+B, as in most apps, unless you are typing
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.shiftKey || e.altKey || e.key.toLowerCase() !== 'b') return
      const t = e.target
      if (t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return
      e.preventDefault()
      useUIStore.getState().toggleAriaSidebar()
    }
    document.addEventListener('keydown', onKey)
    document.documentElement.setAttribute('data-ar-ready', '1')
    return () => {
      document.removeEventListener('keydown', onKey)
      document.documentElement.removeAttribute('data-ar-ready')
    }
  }, [])

  // Search as you type, like the real thing: the results page follows the field
  useEffect(() => () => window.clearTimeout(timer.current), [])
  const onType = (value: string) => {
    setQuery(value)
    window.clearTimeout(timer.current)
    const q = value.trim()
    if (!q) return
    timer.current = window.setTimeout(() => router.push(`/search?q=${encodeURIComponent(q)}`), 450)
  }

  const link = (href: string, label: string, icon: IconName, active: boolean) => (
    <Link key={href + label} href={href} className="ar-link" aria-current={active ? 'page' : undefined} data-tip={label}>
      <Icon d={icon} />
      <span>{label}</span>
    </Link>
  )
  const onLibrary = pathname === '/library'

  return (
    <div className="ar-shell">
      <aside className="ar-sidebar" aria-label="Sidebar" aria-hidden={closed} inert={closed}>
        <div className="ar-sidebar-head">
        <Link href="/" className="ar-logo" aria-label="Free Music home">
          <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><rect width="24" height="24" rx="6" fill="var(--accent)" /><path fill="#fff" d="M16.5 5.5v9.2a2.6 2.6 0 1 1-1.4-2.3V8.3l-5.2 1.1v7.3a2.6 2.6 0 1 1-1.4-2.3V7.7l8-1.7z" /></svg>
          <span>Music</span>
        </Link>
        <button className="ar-ico ar-side-toggle" onClick={toggleSidebar} aria-label="Hide sidebar" data-tip="Hide sidebar · Ctrl+B" aria-expanded={!closed}>
          <Icon d="panel" />
        </button>
        </div>
        <form className="ar-search" role="search" onSubmit={(e) => { e.preventDefault(); const q = query.trim(); if (q) router.push(`/search?q=${encodeURIComponent(q)}`) }}>
          <Icon d="search" />
          <input type="search" value={query} onChange={(e) => onType(e.target.value)} placeholder="Search" aria-label="Search songs, albums, artists" autoComplete="off" />
        </form>
        <nav aria-label="Browse">
          {link('/', 'Home', 'home', pathname === '/')}
          {link('/explore', 'Browse', 'browse', pathname === '/explore')}
        </nav>
        <div className="ar-group">Library</div>
        <nav aria-label="Library">
          {link('/library?tab=liked', 'Liked Songs', 'heart', onLibrary && tab === 'liked')}
          {link('/library?tab=history', 'Recently Played', 'clock', onLibrary && tab === 'history')}
          {link('/library?tab=playlists', 'All Playlists', 'list', onLibrary && (tab === 'playlists' || !tab))}
        </nav>
        {Object.keys(playlists).length > 0 && (
          <>
            <div className="ar-group">Playlists</div>
            <nav aria-label="Playlists">
              {Object.values(playlists).map((pl) => link(`/library?tab=playlists&id=${pl.id}`, pl.name, 'list', false))}
            </nav>
          </>
        )}
        <div className="ar-spacer" />
        <nav aria-label="App">
          {link('/settings', 'Settings', 'gear', pathname === '/settings')}
        </nav>
        <label className="ar-lang">
          <span>Language</span>
          <select value={language} onChange={(e) => setLanguage(e.target.value)} aria-label="Content language">
            {LANGUAGES.map((l) => <option key={l.value} value={l.value}>{l.label}</option>)}
          </select>
        </label>
      </aside>

      <nav className="ar-tabbar" aria-label="Main">
        {link('/', 'Home', 'home', pathname === '/')}
        {link('/explore', 'Browse', 'browse', pathname === '/explore')}
        {link('/library?tab=playlists', 'Library', 'list', onLibrary)}
        {link('/search', 'Search', 'search', pathname === '/search')}
      </nav>
    </div>
  )
}
