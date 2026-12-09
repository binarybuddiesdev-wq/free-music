'use client'
import { memo, useState } from 'react'
import { FadeImage } from '@/components/ui/FadeImage'
import { ContextMenu } from '@/components/ui/ContextMenu'
import { usePlayerStore } from '@/stores/player.store'
import { useLibraryStore } from '@/stores/library.store'
import { formatDuration, onEnterSpace, sizedImage } from '@/lib/utils'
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
              ? <svg viewBox="0 0 24 24" fill="currentColor" width="14" height="14"><path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z" /></svg>
              : <svg viewBox="0 0 24 24" fill="currentColor" width="14" height="14"><path d="M8 5v14l11-7z" /></svg>}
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
          <svg viewBox="0 0 24 24" fill={liked ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" width="16" height="16"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" /></svg>
        </button>
        <div className="ar-row-time">{formatDuration(song.duration)}</div>
      </div>
      {ctx && <ContextMenu song={song} x={ctx.x} y={ctx.y} onClose={() => setCtx(null)} />}
    </>
  )
})
