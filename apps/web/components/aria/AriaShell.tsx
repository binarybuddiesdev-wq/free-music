'use client'
import Link from 'next/link'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { useLibraryStore } from '@/stores/library.store'
import { useUIStore } from '@/stores/ui.store'
import { useSettingsStore } from '@/stores/settings.store'
import { LANGUAGES } from '@/lib/languages'

const I = {
  home: <path d="M12 3 3 10.2V21h6v-6h6v6h6V10.2L12 3z" />,
  browse: <path d="M4 4h7v7H4V4zm9 0h7v7h-7V4zM4 13h7v7H4v-7zm9 0h7v7h-7v-7z" />,
  heart: <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />,
  clock: <path d="M13 3a9 9 0 0 0-9 9H1l3.89 3.89.07.14L9 12H6c0-3.87 3.13-7 7-7s7 3.13 7 7-3.13 7-7 7c-1.93 0-3.68-.79-4.94-2.06l-1.42 1.42C8.27 19.99 10.51 21 13 21a9 9 0 0 0 0-18zm-1 5v5l4.28 2.54.72-1.21-3.5-2.08V8H12z" />,
  panel: <path d="M3 5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5zm6 0H5v14h4V5z" />,
  list: <path d="M3 5h12v2H3V5zm0 4h12v2H3V9zm0 4h8v2H3v-2zm13-3v6.55A3 3 0 1 0 18 19v-7h3v-2h-5z" />,
  gear: <path d="M19.4 13a7.5 7.5 0 0 0 0-2l2.1-1.6-2-3.5-2.5 1a7.7 7.7 0 0 0-1.7-1L15 3h-4l-.4 2.9a7.7 7.7 0 0 0-1.7 1l-2.5-1-2 3.5L6.6 11a7.5 7.5 0 0 0 0 2l-2.1 1.6 2 3.5 2.5-1c.5.4 1.1.7 1.7 1L11 21h4l.4-2.9c.6-.3 1.2-.6 1.7-1l2.5 1 2-3.5-2.2-1.6zM13 15.5a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7z" />,
  search: <path d="M15.5 14h-.79l-.28-.27A6.5 6.5 0 1 0 14 15.5l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0a4.5 4.5 0 1 1 0-9 4.5 4.5 0 0 1 0 9z" />,
}
function Icon({ d }: { d: keyof typeof I }) {
  return <svg viewBox="0 0 24 24" fill="currentColor" width="20" height="20" aria-hidden="true">{I[d]}</svg>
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

  const link = (href: string, label: string, icon: keyof typeof I, active: boolean) => (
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
