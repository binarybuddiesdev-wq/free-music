'use client'
import { FadeImage } from '@/components/ui/FadeImage'
import { usePlayerStore } from '@/stores/player.store'
import { useLibraryStore } from '@/stores/library.store'
import { useUIStore } from '@/stores/ui.store'
import { MiniProgressBar } from '@/components/player/MiniPlayer'
import { setExpandedAnimated } from '@/components/player/expand'
import { formatDuration, sizedImage } from '@/lib/utils'
import { tap } from '@/lib/haptics'

/** A full-width colour bar: square artwork, the title as a headline, chunky controls. Shown only in Marquee. */
export function MarqueePlayer() {
  const song = usePlayerStore((s) => s.currentSong)
  const isPlaying = usePlayerStore((s) => s.isPlaying)
  const isLoading = usePlayerStore((s) => s.isLoading)
  const isExpanded = usePlayerStore((s) => s.isExpanded)
  const togglePlay = usePlayerStore((s) => s.togglePlay)
  const next = usePlayerStore((s) => s.next)
  const prev = usePlayerStore((s) => s.prev)
  const seconds = usePlayerStore((s) => Math.floor(s.progress))
  const duration = usePlayerStore((s) => s.duration)
  const liked = useLibraryStore((s) => (song ? Boolean(s.likedSongs[song.id]) : false))
  const toggleLike = useLibraryStore((s) => s.toggleLike)
  const toggleQueue = useUIStore((s) => s.toggleQueue)

  if (!song) return null

  return (
    <div className="mq-player" data-playing={isPlaying ? 'true' : 'false'}>
      <MiniProgressBar />
      <div className="mq-player-row">
        <button className="mq-player-art" onClick={() => setExpandedAnimated(!isExpanded)} aria-label="Open the full player" style={{ viewTransitionName: isExpanded ? 'none' : 'player-art' }}>
          {song.image && <FadeImage src={sizedImage(song.image, 150)} alt="" fill sizes="72px" style={{ objectFit: 'cover' }} unoptimized />}
        </button>
        <div className="mq-player-text">
          <div className="mq-player-title">{song.title}</div>
          <div className="mq-player-artist">{song.artist}</div>
        </div>
        <div className="mq-player-controls">
          <button onClick={() => { tap(); prev() }} aria-label="Previous">
            <svg viewBox="0 0 24 24" fill="currentColor" width="22" height="22"><path d="M6 6h2v12H6zm3.5 6 8.5 6V6z" /></svg>
          </button>
          <button className="mq-play" onClick={() => { tap('medium'); togglePlay() }} aria-label={isPlaying ? 'Pause' : 'Play'}>
            {isLoading ? <span className="mq-spin" /> : isPlaying ? (
              <svg viewBox="0 0 24 24" fill="currentColor" width="28" height="28"><path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z" /></svg>
            ) : (
              <svg viewBox="0 0 24 24" fill="currentColor" width="28" height="28"><path d="M8 5v14l11-7z" /></svg>
            )}
          </button>
          <button onClick={() => { tap(); next() }} aria-label="Next">
            <svg viewBox="0 0 24 24" fill="currentColor" width="22" height="22"><path d="M6 18l8.5-6L6 6v12zM16 6v12h2V6h-2z" /></svg>
          </button>
        </div>
        <div className="mq-player-time">{formatDuration(seconds)} / {formatDuration(duration)}</div>
        <div className="mq-player-extra">
          <button onClick={() => { tap(liked ? 'light' : 'success'); toggleLike(song) }} aria-label={liked ? 'Unlike' : 'Like'} aria-pressed={liked} className={liked ? 'is-on' : undefined}>
            <svg viewBox="0 0 24 24" fill={liked ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" width="22" height="22"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" /></svg>
          </button>
          <button onClick={toggleQueue} aria-label="Up next queue">
            <svg viewBox="0 0 24 24" fill="currentColor" width="22" height="22"><path d="M3 13h2v-2H3v2zm0 4h2v-2H3v2zm0-8h2V7H3v2zm4 4h14v-2H7v2zm0 4h14v-2H7v2zM7 7v2h14V7H7z" /></svg>
          </button>
        </div>
      </div>
    </div>
  )
}
