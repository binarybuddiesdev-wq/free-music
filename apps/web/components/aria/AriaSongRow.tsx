'use client'
import { memo, useState } from 'react'
import { FadeImage } from '@/components/ui/FadeImage'
import { ContextMenu } from '@/components/ui/ContextMenu'
import { usePlayerStore } from '@/stores/player.store'
import { useLibraryStore } from '@/stores/library.store'
import { formatDuration, onEnterSpace, sizedImage } from '@/lib/utils'
import { Heart, Pause, Play } from 'lucide-react'
import type { Song } from '@/types/music'

/** A song as a list row: artwork with a play overlay, title, artist, album and time; the like button appears on hover. */
export const AriaSongRow = memo(function AriaSongRow({ song, queue, index }: { song: Song; queue: Song[]; index: number }) {
  const playSong = usePlayerStore((s) => s.playSong)
  const isCurrent = usePlayerStore((s) => s.currentSong?.id === song.id)
  const playing = usePlayerStore((s) => s.currentSong?.id === song.id && s.isPlaying)
  const liked = useLibraryStore((s) => Boolean(s.likedSongs[song.id]))
  const toggleLike = useLibraryStore((s) => s.toggleLike)
  const [ctx, setCtx] = useState<{ x: number; y: number } | null>(null)
  const act = () => playSong(song, queue, index)
  return (
    <>
      <div
        role="button"
        tabIndex={0}
        className={`ar-row${isCurrent ? ' is-current' : ''}`}
        onClick={act}
        onKeyDown={(e) => onEnterSpace(e, act)}
        onContextMenu={(e) => { e.preventDefault(); setCtx({ x: e.clientX, y: e.clientY }) }}
      >
        <div className="ar-song-art">
          {song.image && <FadeImage src={sizedImage(song.image, 150)} alt="" fill sizes="48px" style={{ objectFit: 'cover' }} unoptimized />}
          <span className="ar-card-play" aria-hidden="true">
            {playing
              ? <Pause size={14} fill="currentColor" strokeWidth={1.5} aria-hidden="true" />
              : <Play size={14} fill="currentColor" strokeWidth={1.5} aria-hidden="true" />}
          </span>
        </div>
        <div className="ar-row-main"><b>{song.title}</b><i>{song.artist}</i></div>
        <div className="ar-row-album">{song.album}</div>
        <button
          className={`ar-row-like${liked ? ' is-on' : ''}`}
          onClick={(e) => { e.stopPropagation(); toggleLike(song) }}
          aria-label={liked ? 'Remove from Liked Songs' : 'Add to Liked Songs'}
          aria-pressed={liked}
          data-tip={liked ? 'Remove from Liked Songs' : 'Add to Liked Songs'}
        >
          <Heart size={16} strokeWidth={2} fill={liked ? 'currentColor' : 'none'} aria-hidden="true" />
        </button>
        <div className="ar-row-time">{formatDuration(song.duration)}</div>
      </div>
      {ctx && <ContextMenu song={song} x={ctx.x} y={ctx.y} onClose={() => setCtx(null)} />}
    </>
  )
})
