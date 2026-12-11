'use client'
import { Disc3, Clapperboard } from 'lucide-react'
import { useApi } from '@/lib/use-api'
import type { Track } from '@/lib/types'
import { usePlayer } from '@/stores/player'

/** Song | Video toggle. Appears once the other version of the current track has been found. */
export function VersionSwitch({ track }: { track: Track }) {
  const want = track.video ? 'song' : 'video'
  const params = new URLSearchParams({ id: track.id, title: track.title, artist: track.artists, duration: String(track.duration), want })
  const { data } = useApi<{ track: Track | null }>(`/api/counterpart?${params}`)
  const other = data?.track
  if (!other) return null
  const [song, video] = track.video ? [other, track] : [track, other]
  return (
    <div className="version-switch" role="radiogroup" aria-label="Version">
      <button role="radio" aria-checked={!track.video} className="segment" onClick={() => { if (track.video) usePlayer.getState().switchVersion(song) }}><Disc3 size={15} aria-hidden="true" /> Song</button>
      <button role="radio" aria-checked={Boolean(track.video)} className="segment" onClick={() => { if (!track.video) usePlayer.getState().switchVersion(video) }}><Clapperboard size={15} aria-hidden="true" /> Video</button>
    </div>
  )
}
