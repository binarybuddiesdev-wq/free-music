'use client'
import { ChevronUp, ListMusic } from 'lucide-react'
import { Cover } from './Cover'
import { Seekbar } from './Seekbar'
import { Transport } from './Transport'
import { currentTrack, usePlayer } from '@/stores/player'
import { formatTime } from '@/lib/media'

/** The floating player bar. Hidden until something is queued. */
export function Dock() {
  const track = usePlayer(currentTrack)
  const progress = usePlayer((s) => s.progress)
  const duration = usePlayer((s) => s.duration)
  const error = usePlayer((s) => s.error)
  if (!track) return null
  return (
    <div className="dock" role="region" aria-label="Player">
      <button className="dock-track" onClick={() => usePlayer.getState().setExpanded(true)} aria-label="Open Now Playing" data-tip="Open Now Playing">
        <Cover src={track.cover} className="dock-art" />
        <span className="dock-text" key={track.id}>
          <b>{track.title}</b>
          <i>{error ?? track.artists}</i>
        </span>
        <ChevronUp size={18} className="dock-chevron" aria-hidden="true" />
      </button>
      <div className="dock-center">
        <Transport />
        <div className="dock-seek">
          <span>{formatTime(progress)}</span>
          <Seekbar value={progress} max={duration} onSeek={(t) => usePlayer.getState().seek(t)} label="Playback position" />
          <span>{formatTime(duration)}</span>
        </div>
      </div>
      <button className="icon-btn dock-queue" aria-label="Queue" data-tip="Queue" onClick={() => usePlayer.getState().setQueueOpen(true)}><ListMusic size={20} /></button>
    </div>
  )
}
