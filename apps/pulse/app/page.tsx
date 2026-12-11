'use client'
import { ForYou } from '@/components/ForYou'
import { Shelf, CollectionCard, TrackCard } from '@/components/Shelf'
import { useApi } from '@/lib/use-api'
import type { Track } from '@/lib/types'
import type { Card } from '@/lib/ytm-types'
import { useLibrary } from '@/stores/library'

interface HomeResponse { shelves: { title: string; cards: Card[]; tracks: Track[] }[] }

function greeting(): string {
  const h = new Date().getHours()
  return h < 5 ? 'Late night' : h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'
}

export default function HomePage() {
  const recent = useLibrary((s) => s.recent)
  const { data, error, loading, reload } = useApi<HomeResponse>('/api/home')
  return (
    <div className="page">
      <h1 className="hero" suppressHydrationWarning>{greeting()}</h1>
      {recent.length > 0 && (
        <Shelf title="Recently played">
          {recent.slice(0, 14).map((t) => <TrackCard key={t.id} track={t} queue={recent} />)}
        </Shelf>
      )}
      <ForYou />
      {loading && <div className="skeleton-shelf" aria-busy="true">{Array.from({ length: 8 }, (_, i) => <span key={i} className="skeleton" />)}</div>}
      {error && <div className="notice">Home could not load. <button className="link-btn" onClick={reload}>Try again</button></div>}
      {data?.shelves.map((shelf) => (
        <Shelf key={shelf.title} title={shelf.title}>
          {shelf.cards.map((c) => <CollectionCard key={c.id} card={c} />)}
          {shelf.tracks.map((t) => <TrackCard key={t.id} track={t} queue={shelf.tracks} />)}
        </Shelf>
      ))}
    </div>
  )
}
