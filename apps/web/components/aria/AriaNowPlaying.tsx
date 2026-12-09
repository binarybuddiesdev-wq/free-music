'use client'
import dynamic from 'next/dynamic'
import { useEffect, useRef, useState } from 'react'
import { ChevronDown, Heart, ListMusic, MessageSquareQuote, Pause, Play, Repeat, Repeat1, Shuffle, SkipBack, SkipForward } from 'lucide-react'
import { FadeImage } from '@/components/ui/FadeImage'
import { useDialogFocus } from '@/components/ui/useDialogFocus'
import { MiniProgressBar } from '@/components/player/MiniPlayer'
import { setExpandedAnimated } from '@/components/player/expand'
import { usePlayerStore } from '@/stores/player.store'
import { useQueueStore } from '@/stores/queue.store'
import { useLibraryStore } from '@/stores/library.store'
import { useUIStore } from '@/stores/ui.store'
import { formatDuration, sizedImage } from '@/lib/utils'
import { tap } from '@/lib/haptics'

const LyricsPanel = dynamic(() => import('@/components/player/LyricsPanel').then((m) => m.LyricsPanel), { ssr: false })

const EXIT_MS = 260

function Times() {
  const seconds = usePlayerStore((s) => Math.floor(s.progress))
  const duration = usePlayerStore((s) => s.duration)
  return (
    <div className="an-times">
      <span>{formatDuration(seconds)}</span>
      <span>-{formatDuration(Math.max(0, duration - seconds))}</span>
    </div>
  )
}

/**
 * Full-screen Now Playing: blurred artwork as the room, a large cover that settles back when paused,
 * title with like, scrubber with elapsed and remaining time, transport, and large synced lyrics beside it.
 * Mounted by the layout only in the Aria interface (the original expanded player handles the others).
 */
export function AriaNowPlaying() {
  const song = usePlayerStore((s) => s.currentSong)
  const isExpanded = usePlayerStore((s) => s.isExpanded)
  const isPlaying = usePlayerStore((s) => s.isPlaying)
  const isLoading = usePlayerStore((s) => s.isLoading)
  const togglePlay = usePlayerStore((s) => s.togglePlay)
  const next = usePlayerStore((s) => s.next)
  const prev = usePlayerStore((s) => s.prev)
  const shuffleOn = useQueueStore((s) => s.shuffleOn)
  const toggleShuffle = useQueueStore((s) => s.toggleShuffle)
  const repeatMode = useQueueStore((s) => s.repeatMode)
  const toggleRepeat = useQueueStore((s) => s.toggleRepeat)
  const liked = useLibraryStore((s) => (song ? Boolean(s.likedSongs[song.id]) : false))
  const toggleLike = useLibraryStore((s) => s.toggleLike)
  const toggleQueue = useUIStore((s) => s.toggleQueue)
  const rootRef = useRef<HTMLDivElement>(null)
  // On narrow screens the lyrics replace the cover instead of sitting beside it
  const [lyricsView, setLyricsView] = useState(false)

  // Stay mounted for the slide-out when the browser has no View Transitions
  const [leaving, setLeaving] = useState(false)
  const wasOpen = useRef(false)
  useEffect(() => {
    if (isExpanded) { wasOpen.current = true; setLeaving(false); return }
    if (!wasOpen.current) return
    wasOpen.current = false
    setLeaving(true)
    const t = window.setTimeout(() => setLeaving(false), EXIT_MS)
    return () => window.clearTimeout(t)
  }, [isExpanded])

  const open = isExpanded && !!song
  useDialogFocus(rootRef, open)

  // The page behind must not scroll while the screen covers it
  useEffect(() => {
    if (!open) return
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = prevOverflow }
  }, [open])

  if (!song || !(isExpanded || leaving)) return null
  const art = song.image ? sizedImage(song.image, 500) : ''

  return (
    <div
      ref={rootRef}
      className={`an-root${leaving && !isExpanded ? ' is-leaving' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-label="Now Playing"
      onKeyDown={(e) => {
        // The global shortcut ignores keys from focused buttons, and this dialog always has one focused
        if (e.key === 'Escape' && !e.defaultPrevented) { e.preventDefault(); setExpandedAnimated(false) }
      }}
      data-view={lyricsView ? 'lyrics' : 'player'}
    >
      {art && <div className="an-bg" key={song.id} style={{ backgroundImage: `url(${art})` }} aria-hidden="true" />}
      <div className="an-scrim" aria-hidden="true" />

      <button className="an-close" onClick={() => setExpandedAnimated(false)} aria-label="Close Now Playing" data-tip="Close · Esc">
        <ChevronDown size={22} strokeWidth={2.2} aria-hidden="true" />
      </button>
      <div className="an-top-right">
        <button className={`an-pill an-lyrics-toggle${lyricsView ? ' is-on' : ''}`} onClick={() => setLyricsView((v) => !v)} aria-label="Lyrics" aria-pressed={lyricsView} data-tip="Lyrics">
          <MessageSquareQuote size={20} strokeWidth={1.9} aria-hidden="true" />
        </button>
        <button className="an-pill" onClick={toggleQueue} aria-label="Up next" data-tip="Up Next">
          <ListMusic size={20} strokeWidth={1.9} aria-hidden="true" />
        </button>
      </div>

      <div className="an-body">
        <section className="an-left" aria-label="Now Playing">
          <div className="an-art" data-playing={isPlaying ? 'true' : 'false'} style={{ viewTransitionName: 'player-art' }}>
            {song.image && <FadeImage src={art} alt="" fill sizes="(max-width: 900px) 80vw, 520px" style={{ objectFit: 'cover' }} unoptimized priority />}
          </div>
          <div className="an-meta" key={song.id}>
            <div className="an-meta-text">
              <div className="an-title">{song.title}</div>
              <div className="an-artist">{song.artist}</div>
            </div>
            <button className={`an-pill an-like${liked ? ' is-on' : ''}`} onClick={() => { tap(liked ? 'light' : 'success'); toggleLike(song) }} aria-label={liked ? 'Remove from Liked Songs' : 'Add to Liked Songs'} aria-pressed={liked} data-tip={liked ? 'Remove from Liked Songs' : 'Add to Liked Songs'}>
              <Heart size={20} strokeWidth={2} fill={liked ? 'currentColor' : 'none'} aria-hidden="true" />
            </button>
          </div>
          <div className="an-progress"><MiniProgressBar /></div>
          <Times />
          <div className="an-controls">
            <button className={`an-ctl an-opt${shuffleOn ? ' is-on' : ''}`} onClick={toggleShuffle} aria-label="Shuffle" aria-pressed={shuffleOn} data-tip="Shuffle · S"><Shuffle size={20} strokeWidth={2} aria-hidden="true" /></button>
            <button className="an-ctl" onClick={() => { tap(); prev() }} aria-label="Previous" data-tip="Previous · Shift+P"><SkipBack size={30} fill="currentColor" strokeWidth={1.4} aria-hidden="true" /></button>
            <button className="an-ctl an-play" onClick={() => { tap('medium'); togglePlay() }} aria-label={isPlaying ? 'Pause' : 'Play'} data-tip={isPlaying ? 'Pause · Space' : 'Play · Space'}>
              {isLoading ? <span className="ar-spin" /> : isPlaying ? <Pause size={40} fill="currentColor" strokeWidth={1.4} aria-hidden="true" /> : <Play size={40} fill="currentColor" strokeWidth={1.4} aria-hidden="true" />}
            </button>
            <button className="an-ctl" onClick={() => { tap(); next() }} aria-label="Next" data-tip="Next · Shift+N"><SkipForward size={30} fill="currentColor" strokeWidth={1.4} aria-hidden="true" /></button>
            <button className={`an-ctl an-opt${repeatMode !== 'none' ? ' is-on' : ''}`} onClick={toggleRepeat} aria-label="Repeat" aria-pressed={repeatMode !== 'none'} data-tip="Repeat · R">
              {repeatMode === 'one' ? <Repeat1 size={20} strokeWidth={2} aria-hidden="true" /> : <Repeat size={20} strokeWidth={2} aria-hidden="true" />}
            </button>
          </div>
        </section>
        <section className="an-right an-lyrics" aria-label="Lyrics">
          <LyricsPanel />
        </section>
      </div>
    </div>
  )
}
