'use client'
import { Suspense, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { Pencil, Play, Shuffle, Trash2 } from 'lucide-react'
import { Mosaic } from '@/components/Mosaic'
import { TrackRow } from '@/components/TrackRow'
import { useReorder } from '@/lib/use-reorder'
import { formatTotal, songCount, totalSeconds } from '@/lib/playlists'
import { selectPlaylist, useLibrary } from '@/stores/library'
import { usePlayer } from '@/stores/player'

function PlaylistView() {
  const id = useSearchParams().get('id') ?? ''
  const router = useRouter()
  const playlist = useLibrary(selectPlaylist(id))
  const [name, setName] = useState<string | null>(null)
  const { bind, over } = useReorder((from, to) => useLibrary.getState().moveInPlaylist(id, from, to))
  if (!playlist) return <div className="page"><div className="notice">That playlist does not exist.</div></div>
  const tracks = playlist.tracks
  const commit = () => { if (name !== null) useLibrary.getState().renamePlaylist(id, name); setName(null) }
  return (
    <div className="page">
      <header className="detail-head">
        <Mosaic tracks={tracks} className="detail-art mosaic" />
        <div>
          <span className="eyebrow">Playlist</span>
          {name === null ? <h1>{playlist.name}</h1> : (
            <form className="rename" onSubmit={(e) => { e.preventDefault(); commit() }}>
              <input className="field" autoFocus value={name} maxLength={80} aria-label="Playlist name" onChange={(e) => setName(e.target.value)} onBlur={commit} />
            </form>
          )}
          <p>{songCount(tracks.length)}{tracks.length ? ` · ${formatTotal(totalSeconds(tracks))}` : ''}</p>
          <div className="list-actions">
            <button className="btn primary" disabled={!tracks.length} onClick={() => usePlayer.getState().playQueue(tracks)}><Play size={18} fill="currentColor" />Play</button>
            <button className="btn" disabled={!tracks.length} onClick={() => usePlayer.getState().playQueue(tracks, 0, true)}><Shuffle size={18} />Shuffle</button>
            <button className="btn" onClick={() => setName(playlist.name)}><Pencil size={17} />Rename</button>
            <button className="btn" onClick={() => { if (window.confirm(`Delete “${playlist.name}”?`)) { router.replace('/library'); useLibrary.getState().deletePlaylist(id) } }}><Trash2 size={17} />Delete</button>
          </div>
        </div>
      </header>
      {tracks.length === 0 ? <div className="notice">Empty for now. Add songs from the “…” menu on any song.</div> : (
        <div className="list">
          {tracks.map((t, i) => <TrackRow key={t.id} track={t} queue={tracks} position={i + 1} context={{ playlistId: id, index: i, count: tracks.length }} dragProps={bind(i)} dropActive={over === i} />)}
        </div>
      )}
    </div>
  )
}

// A static page that reads the id from the query: a service worker can cache it, so playlists open offline
export default function PlaylistPage() {
  return <Suspense><PlaylistView /></Suspense>
}
