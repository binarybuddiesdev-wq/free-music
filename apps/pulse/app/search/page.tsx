'use client'
import { Suspense, useEffect, useRef, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { Search, X } from 'lucide-react'
import { TrackRow } from '@/components/TrackRow'
import { useLibrary } from '@/stores/library'
import { useApi } from '@/lib/use-api'
import type { Track } from '@/lib/types'

const QUICK = ['Arijit Singh', 'Anirudh', 'A. R. Rahman', 'Telugu hits', 'Lofi chill', 'Workout']

function SearchView() {
  const router = useRouter()
  const params = useSearchParams()
  const q = params.get('q') ?? ''
  const type = params.get('type') === 'video' ? 'video' : 'song'
  const [draft, setDraft] = useState(q)
  const [focused, setFocused] = useState(false)
  const [suggestions, setSuggestions] = useState<string[]>([])
  const searches = useLibrary((st) => st.searches)
  const inputRef = useRef<HTMLInputElement>(null)
  const { data, loading, error, reload } = useApi<{ tracks: Track[] }>(q ? `/api/search?q=${encodeURIComponent(q)}&type=${type}` : null)

  useEffect(() => { setDraft(q) }, [q])
  useEffect(() => { if (!q) inputRef.current?.focus() }, [q])

  // Debounced typeahead
  useEffect(() => {
    const text = draft.trim()
    if (!focused || text.length < 2 || text === q) { setSuggestions([]); return }
    const controller = new AbortController()
    const timer = window.setTimeout(() => {
      fetch(`/api/suggest?q=${encodeURIComponent(text)}`, { signal: controller.signal })
        .then((r) => (r.ok ? r.json() : { suggestions: [] }))
        .then((j: { suggestions: string[] }) => setSuggestions(j.suggestions))
        .catch(() => undefined)
    }, 180)
    return () => { window.clearTimeout(timer); controller.abort() }
  }, [draft, focused, q])

  const submit = (text: string) => {
    const value = text.trim()
    useLibrary.getState().addSearch(value)
    setSuggestions([])
    inputRef.current?.blur()
    router.push(value ? `/search?q=${encodeURIComponent(value)}${type === 'video' ? '&type=video' : ''}` : '/search')
  }

  const tracks = data?.tracks ?? []
  return (
    <div className="page">
      <form className="searchbox" role="search" onSubmit={(e) => { e.preventDefault(); submit(draft) }}>
        <Search size={20} aria-hidden="true" />
        <input ref={inputRef} value={draft} onChange={(e) => setDraft(e.target.value)} onFocus={() => setFocused(true)} onBlur={() => window.setTimeout(() => setFocused(false), 120)} placeholder="Songs, artists, albums" aria-label="Search" autoComplete="off" enterKeyHint="search" />
        {draft && <button type="button" className="icon-btn" aria-label="Clear" onClick={() => { setDraft(''); inputRef.current?.focus() }}><X size={18} /></button>}
        {focused && suggestions.length > 0 && (
          <ul className="suggest" role="listbox">
            {suggestions.map((s) => <li key={s}><button type="button" role="option" aria-selected="false" onMouseDown={(e) => { e.preventDefault(); submit(s) }}><Search size={15} aria-hidden="true" />{s}</button></li>)}
          </ul>
        )}
      </form>

      {q && (
        <div className="tabs" role="tablist" aria-label="Result type">
          {(['song', 'video'] as const).map((t) => (
            <button key={t} role="tab" aria-selected={type === t} onClick={() => router.push(`/search?q=${encodeURIComponent(q)}${t === 'video' ? '&type=video' : ''}`)}>{t === 'song' ? 'Songs' : 'Videos'}</button>
          ))}
        </div>
      )}
      {!q && searches.length > 0 && (
        <section className="recent-searches" aria-label="Recent searches">
          <header><h2>Recent</h2><button className="link-btn" onClick={() => useLibrary.getState().clearSearches()}>Clear</button></header>
          <div className="chips">{searches.map((x) => <button key={x} className="chip" onClick={() => submit(x)}>{x}</button>)}</div>
        </section>
      )}
      {!q && (
        <div className="chips" aria-label="Try searching">
          {QUICK.map((s) => <button key={s} className="chip" onClick={() => submit(s)}>{s}</button>)}
        </div>
      )}
      {loading && <div className="skeleton-list" aria-busy="true">{Array.from({ length: 8 }, (_, i) => <span key={i} className="skeleton" />)}</div>}
      {error && <div className="notice">{error}. <button className="link-btn" onClick={reload}>Try again</button></div>}
      {q && !loading && !error && tracks.length === 0 && <div className="notice">No {type === 'video' ? 'videos' : 'songs'} found for “{q}”.</div>}
      {tracks.length > 0 && (
        <div className="list">
          <div className="list-actions">
            <button className="btn primary" onClick={() => import('@/stores/player').then((m) => m.usePlayer.getState().playQueue(tracks))}>Play all</button>
          </div>
          {tracks.map((t, i) => <TrackRow key={t.id} track={t} queue={tracks} position={i + 1} />)}
        </div>
      )}
    </div>
  )
}

export default function SearchPage() {
  return <Suspense><SearchView /></Suspense>
}
