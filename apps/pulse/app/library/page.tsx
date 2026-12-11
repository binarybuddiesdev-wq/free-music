'use client'
import { useState } from 'react'
import { Play, Shuffle } from 'lucide-react'
import { TrackRow } from '@/components/TrackRow'
import { useLibrary } from '@/stores/library'
import { usePlayer } from '@/stores/player'

export default function LibraryPage() {
  const liked = useLibrary((s) => s.liked)
  const recent = useLibrary((s) => s.recent)
  const [tab, setTab] = useState<'liked' | 'recent'>('liked')
  const likedList = Object.values(liked).reverse()
  const list = tab === 'liked' ? likedList : recent
  return (
    <div className="page">
      <h1 className="hero">Library</h1>
      <div className="tabs" role="tablist">
        <button role="tab" aria-selected={tab === 'liked'} onClick={() => setTab('liked')}>Liked · {likedList.length}</button>
        <button role="tab" aria-selected={tab === 'recent'} onClick={() => setTab('recent')}>Recent · {recent.length}</button>
      </div>
      {list.length === 0 ? (
        <div className="notice">{tab === 'liked' ? 'Tap the heart on any song and it will show up here.' : 'Songs you play will show up here.'}</div>
      ) : (
        <div className="list">
          <div className="list-actions">
            <button className="btn primary" onClick={() => usePlayer.getState().playQueue(list)}><Play size={18} fill="currentColor" />Play</button>
            <button className="btn" onClick={() => usePlayer.getState().playQueue(list, 0, true)}><Shuffle size={18} />Shuffle</button>
          </div>
          {list.map((t, i) => <TrackRow key={t.id} track={t} queue={list} position={i + 1} />)}
        </div>
      )}
    </div>
  )
}
