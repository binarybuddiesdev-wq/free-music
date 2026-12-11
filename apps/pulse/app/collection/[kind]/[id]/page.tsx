'use client'
import { use } from 'react'
import { Play, Shuffle } from 'lucide-react'
import { Cover } from '@/components/Cover'
import { TrackRow } from '@/components/TrackRow'
import { useApi } from '@/lib/use-api'
import type { Track } from '@/lib/types'
import { usePlayer } from '@/stores/player'

export default function CollectionPage({ params }: { params: Promise<{ kind: string; id: string }> }) {
  const { kind, id } = use(params)
  const valid = kind === 'playlist' || kind === 'album'
  const { data, loading, error, reload } = useApi<{ title: string; subtitle: string; cover: string; tracks: Track[] }>(valid ? `/api/collection?kind=${kind}&id=${encodeURIComponent(id)}` : null)
  if (!valid) return <div className="page"><div className="notice">That page does not exist.</div></div>
  return (
    <div className="page">
      {loading && <div className="skeleton-list" aria-busy="true">{Array.from({ length: 8 }, (_, i) => <span key={i} className="skeleton" />)}</div>}
      {error && <div className="notice">{error}. <button className="link-btn" onClick={reload}>Try again</button></div>}
      {data && (
        <>
          <header className="detail-head">
            <Cover src={data.cover} className="detail-art" />
            <div>
              <span className="eyebrow">{kind}</span>
              <h1>{data.title}</h1>
              <p>{data.subtitle}</p>
              <div className="list-actions">
                <button className="btn primary" onClick={() => usePlayer.getState().playQueue(data.tracks)} disabled={data.tracks.length === 0}><Play size={18} fill="currentColor" />Play</button>
                <button className="btn" onClick={() => usePlayer.getState().playQueue(data.tracks, 0, true)} disabled={data.tracks.length === 0}><Shuffle size={18} />Shuffle</button>
              </div>
            </div>
          </header>
          <div className="list">{data.tracks.map((t, i) => <TrackRow key={`${t.id}-${i}`} track={t} queue={data.tracks} position={i + 1} />)}</div>
        </>
      )}
    </div>
  )
}
