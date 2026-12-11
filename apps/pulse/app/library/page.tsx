'use client'
import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Play, Plus, Shuffle, Trash2 } from 'lucide-react'
import { BackupTools } from '@/components/BackupTools'
import { Mosaic } from '@/components/Mosaic'
import { TrackRow } from '@/components/TrackRow'
import { useLibrary } from '@/stores/library'
import { usePlayer } from '@/stores/player'
import { formatTotal, songCount, sortTracks, totalSeconds, type SortMode } from '@/lib/playlists'

type Tab = 'liked' | 'playlists' | 'history'

export default function LibraryPage() {
  const liked = useLibrary((s) => s.liked)
  const recent = useLibrary((s) => s.recent)
  const playlists = useLibrary((s) => s.playlists)
  const router = useRouter()
  const [tab, setTab] = useState<Tab>('liked')
  const likedList = Object.values(liked).reverse()
  const [sort, setSort] = useState<SortMode>('added')
  const list = tab === 'liked' ? sortTracks(likedList, sort) : recent
  return (
    <div className="page">
      <h1 className="hero">Library</h1>
      <div className="tabs" role="tablist">
        <button role="tab" aria-selected={tab === 'liked'} onClick={() => setTab('liked')}>Liked · {likedList.length}</button>
        <button role="tab" aria-selected={tab === 'playlists'} onClick={() => setTab('playlists')}>Playlists · {playlists.length}</button>
        <button role="tab" aria-selected={tab === 'history'} onClick={() => setTab('history')}>History · {recent.length}</button>
      </div>
      {tab === 'playlists' ? (
        <>
          <div className="library-tools">
            <button className="btn primary" onClick={() => { const id = useLibrary.getState().createPlaylist('New playlist'); router.push(`/playlist/${id}`) }}><Plus size={17} />New playlist</button>
          </div>
          {playlists.length === 0 ? <div className="notice">Make a playlist, then add songs from the “…” menu on any song.</div> : (
            <div className="playlist-grid">
              {playlists.map((p) => (
                <Link key={p.id} className="playlist-card" href={`/playlist/${p.id}`}>
                  <Mosaic tracks={p.tracks} />
                  <b>{p.name}</b><i>{songCount(p.tracks.length)}{p.tracks.length ? ` · ${formatTotal(totalSeconds(p.tracks))}` : ''}</i>
                </Link>
              ))}
            </div>
          )}
        </>
      ) : list.length === 0 ? (
        <div className="notice">{tab === 'liked' ? 'Tap the heart on any song and it will show up here.' : 'Songs you play will show up here.'}</div>
      ) : (
        <div className="list">
          <div className="list-actions">
            <button className="btn primary" onClick={() => usePlayer.getState().playQueue(list)}><Play size={18} fill="currentColor" />Play</button>
            <button className="btn" onClick={() => usePlayer.getState().playQueue(list, 0, true)}><Shuffle size={18} />Shuffle</button>
            {tab === 'liked' && (
              <select className="field sort" aria-label="Sort" value={sort} onChange={(e) => setSort(e.target.value as SortMode)}>
                <option value="added">Recently liked</option><option value="title">Title</option><option value="artist">Artist</option><option value="duration">Length</option>
              </select>
            )}
            {tab === 'history' && <button className="btn" onClick={() => { if (window.confirm('Clear your listening history?')) useLibrary.getState().clearRecent() }}><Trash2 size={17} />Clear</button>}
          </div>
          {list.map((t, i) => <TrackRow key={t.id} track={t} queue={list} position={i + 1} />)}
        </div>
      )}
      <div className="library-tools"><BackupTools /></div>
    </div>
  )
}
