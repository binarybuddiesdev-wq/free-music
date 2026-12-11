'use client'
import { useState } from 'react'
import { ListMusic, Plus } from 'lucide-react'
import { useLibrary } from '@/stores/library'
import { showToast } from '@/stores/toast'
import type { Track } from '@/lib/types'

/** Choose a playlist to add songs to, or make a new one. Used inside the song menu and the queue. */
export function PlaylistPicker({ tracks, onDone }: { tracks: Track[]; onDone: () => void }) {
  const playlists = useLibrary((s) => s.playlists)
  const [name, setName] = useState('')
  const [creating, setCreating] = useState(playlists.length === 0)

  const addTo = (id: string, label: string) => {
    const added = useLibrary.getState().addToPlaylist(id, tracks)
    showToast(added === 0 ? `Already in ${label}` : `Added ${added === 1 ? 'to' : `${added} songs to`} ${label}`)
    onDone()
  }
  const create = () => {
    const id = useLibrary.getState().createPlaylist(name, tracks)
    showToast(`Created “${useLibrary.getState().playlists.find((p) => p.id === id)?.name}”`)
    onDone()
  }
  return (
    <div className="picker">
      {creating ? (
        <form className="picker-new" onSubmit={(e) => { e.preventDefault(); create() }}>
          <input autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="Playlist name" aria-label="Playlist name" maxLength={80} />
          <button className="btn primary" type="submit">Create</button>
        </form>
      ) : (
        <button className="menu-item" onClick={() => setCreating(true)}><Plus size={17} aria-hidden="true" />New playlist</button>
      )}
      <ul className="picker-list">
        {playlists.map((p) => (
          <li key={p.id}><button className="menu-item" onClick={() => addTo(p.id, p.name)}><ListMusic size={17} aria-hidden="true" /><span>{p.name}</span><i>{p.tracks.length}</i></button></li>
        ))}
      </ul>
    </div>
  )
}
