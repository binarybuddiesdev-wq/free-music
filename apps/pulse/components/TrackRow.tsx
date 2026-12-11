'use client'
import { memo } from 'react'
import { Clapperboard, Heart, ListPlus, Pause, Play } from 'lucide-react'
import { Cover } from './Cover'
import { formatTime } from '@/lib/media'
import type { Track } from '@/lib/types'
import { usePlayer } from '@/stores/player'
import { useLibrary } from '@/stores/library'

interface Props { track: Track; queue: Track[]; position?: number }

export const TrackRow = memo(function TrackRow({ track, queue, position }: Props) {
  const isCurrent = usePlayer((s) => s.queue[s.index]?.id === track.id)
  const playing = usePlayer((s) => s.queue[s.index]?.id === track.id && s.wantsPlay)
  const liked = useLibrary((s) => Boolean(s.liked[track.id]))
  const act = () => {
    const p = usePlayer.getState()
    if (isCurrent) p.toggle()
    else p.play(track, queue)
  }
  return (
    <div className={`row${isCurrent ? ' is-current' : ''}`} role="button" tabIndex={0} onClick={act} onKeyDown={(e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target === e.currentTarget) { e.preventDefault(); act() } }}>
      <span className="row-pos">{position ?? ''}</span>
      <span className="row-art"><Cover src={track.cover} /><span className="row-play" aria-hidden="true">{playing ? <Pause size={18} fill="currentColor" /> : <Play size={18} fill="currentColor" />}</span></span>
      <span className="row-main"><b>{track.title}</b><i>{track.video && <Clapperboard size={12} aria-label="Video" className="row-badge" />}{track.artists}</i></span>
      <span className="row-album">{track.album}</span>
      <button className="icon-btn" aria-label="Add to queue" data-tip="Add to queue" onClick={(e) => { e.stopPropagation(); usePlayer.getState().enqueue(track) }}><ListPlus size={18} /></button>
      <button className={`icon-btn${liked ? ' is-on' : ''}`} aria-label={liked ? 'Unlike' : 'Like'} aria-pressed={liked} onClick={(e) => { e.stopPropagation(); useLibrary.getState().toggleLike(track) }}><Heart size={18} fill={liked ? 'currentColor' : 'none'} /></button>
      <span className="row-time">{track.duration ? formatTime(track.duration) : ''}</span>
    </div>
  )
})
