'use client'
import Link from 'next/link'
import { Play } from 'lucide-react'
import { Cover } from './Cover'
import type { Card } from '@/lib/ytm-types'
import type { Track } from '@/lib/types'
import { usePlayer } from '@/stores/player'

export function Shelf({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="shelf">
      <h2>{title}</h2>
      <div className="shelf-scroll">{children}</div>
    </section>
  )
}

export function CollectionCard({ card }: { card: Card }) {
  // YouTube prefixes playlist browse ids with "VL"; the page wants the bare id
  const id = card.kind === 'playlist' ? card.id.replace(/^VL/, '') : card.id
  if (card.kind === 'artist') {
    return (
      <Link className="card" href={`/search?q=${encodeURIComponent(card.title)}`}>
        <Cover src={card.cover} className="card-art round" />
        <b>{card.title}</b><i>{card.subtitle}</i>
      </Link>
    )
  }
  return (
    <Link className="card" href={`/collection/${card.kind}/${id}`}>
      <Cover src={card.cover} className="card-art" />
      <b>{card.title}</b><i>{card.subtitle}</i>
    </Link>
  )
}

export function TrackCard({ track, queue }: { track: Track; queue: Track[] }) {
  return (
    <button className="card" onClick={() => usePlayer.getState().play(track, queue)}>
      <span className="card-art-wrap"><Cover src={track.cover} className="card-art" /><span className="card-play" aria-hidden="true"><Play size={20} fill="currentColor" /></span></span>
      <b>{track.title}</b><i>{track.artists}</i>
    </button>
  )
}
