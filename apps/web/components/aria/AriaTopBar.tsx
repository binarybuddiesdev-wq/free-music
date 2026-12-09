'use client'
import { FadeImage } from '@/components/ui/FadeImage'
import { usePlayerStore } from '@/stores/player.store'
import { useQueueStore } from '@/stores/queue.store'
import { useUIStore } from '@/stores/ui.store'
import { MiniProgressBar } from '@/components/player/MiniPlayer'
import { setExpandedAnimated } from '@/components/player/expand'
import { sizedImage } from '@/lib/utils'
import { tap } from '@/lib/haptics'

const Svg = ({ children, size = 20 }: { children: React.ReactNode; size?: number }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" width={size} height={size} aria-hidden="true">{children}</svg>
)

/** Apple-style top bar: transport on the left, the "now playing" lozenge in the middle, volume and queue on the right. */
export function AriaTopBar() {
  const song = usePlayerStore((s) => s.currentSong)
  const isPlaying = usePlayerStore((s) => s.isPlaying)
  const isLoading = usePlayerStore((s) => s.isLoading)
  const isExpanded = usePlayerStore((s) => s.isExpanded)
  const volume = usePlayerStore((s) => s.volume)
  const setVolume = usePlayerStore((s) => s.setVolume)
  const togglePlay = usePlayerStore((s) => s.togglePlay)
  const next = usePlayerStore((s) => s.next)
  const prev = usePlayerStore((s) => s.prev)
  const shuffleOn = useQueueStore((s) => s.shuffleOn)
  const toggleShuffle = useQueueStore((s) => s.toggleShuffle)
  const repeatMode = useQueueStore((s) => s.repeatMode)
  const toggleRepeat = useQueueStore((s) => s.toggleRepeat)
  const toggleQueue = useUIStore((s) => s.toggleQueue)
  const toggleSidebar = useUIStore((s) => s.toggleAriaSidebar)

  return (
    <header className="ar-topbar" data-idle={song ? 'false' : 'true'}>
      <button className="ar-ico ar-open-side" onClick={toggleSidebar} aria-label="Show sidebar" data-tip="Show sidebar · Ctrl+B">
        <Svg size={20}><path d="M3 5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5zm6 0H5v14h4V5z" /></Svg>
      </button>
      <div className="ar-transport">
        <button className={`ar-ico ar-opt${shuffleOn ? ' is-on' : ''}`} onClick={toggleShuffle} aria-label="Shuffle" data-tip="Shuffle · S" aria-pressed={shuffleOn} disabled={!song}>
          <Svg size={18}><path d="M10.59 9.17 5.41 4 4 5.41l5.17 5.17 1.42-1.41zM14.5 4l2.04 2.04L4 18.59 5.41 20 17.96 7.46 20 9.5V4h-5.5zm.33 9.41-1.41 1.41 3.13 3.13L14.5 20H20v-5.5l-2.04 2.04-3.13-3.13z" /></Svg>
        </button>
        <button className="ar-ico" onClick={() => { tap(); prev() }} aria-label="Previous" data-tip="Previous · Shift+P" disabled={!song}>
          <Svg size={24}><path d="M6 6h2v12H6zm3.5 6 8.5 6V6z" /></Svg>
        </button>
        <button className="ar-ico ar-play" onClick={() => { tap('medium'); togglePlay() }} aria-label={isPlaying ? 'Pause' : 'Play'} data-tip={isPlaying ? 'Pause · Space' : 'Play · Space'} disabled={!song}>
          {isLoading ? <span className="ar-spin" /> : isPlaying
            ? <Svg size={30}><path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z" /></Svg>
            : <Svg size={30}><path d="M8 5v14l11-7z" /></Svg>}
        </button>
        <button className="ar-ico" onClick={() => { tap(); next() }} aria-label="Next" data-tip="Next · Shift+N" disabled={!song}>
          <Svg size={24}><path d="M6 18l8.5-6L6 6v12zM16 6v12h2V6h-2z" /></Svg>
        </button>
        <button className={`ar-ico ar-opt${repeatMode !== 'none' ? ' is-on' : ''}`} onClick={toggleRepeat} aria-label="Repeat" data-tip="Repeat · R" aria-pressed={repeatMode !== 'none'} disabled={!song}>
          <Svg size={18}><path d="M7 7h10v3l4-4-4-4v3H5v6h2V7zm10 10H7v-3l-4 4 4 4v-3h12v-6h-2v4z" /></Svg>
        </button>
      </div>

      <div className="ar-lozenge">
        {song ? (
          <>
            <button className="ar-lozenge-art" onClick={() => setExpandedAnimated(!isExpanded)} aria-label="Open Now Playing" data-tip="Open Now Playing" style={{ viewTransitionName: isExpanded ? 'none' : 'player-art' }}>
              {song.image && <FadeImage src={sizedImage(song.image, 150)} alt="" fill sizes="40px" style={{ objectFit: 'cover' }} unoptimized />}
            </button>
            <div className="ar-lozenge-text" key={song.id}>
              <div className="ar-lozenge-title">{song.title}</div>
              <div className="ar-lozenge-artist">{song.artist}{song.album ? ` — ${song.album}` : ''}</div>
            </div>
            <MiniProgressBar />
          </>
        ) : (
          <div className="ar-lozenge-empty" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M16.5 5.5v9.2a2.6 2.6 0 1 1-1.4-2.3V8.3l-5.2 1.1v7.3a2.6 2.6 0 1 1-1.4-2.3V7.7l8-1.7z" /></svg>
          </div>
        )}
      </div>

      <div className="ar-right">
        <label className="ar-vol">
          <Svg size={18}><path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3A4.5 4.5 0 0 0 14 8v8a4.5 4.5 0 0 0 2.5-4z" /></Svg>
          <input type="range" min={0} max={1} step={0.01} value={volume} style={{ ["--fill" as string]: `${Math.round(volume * 100)}%` }} onChange={(e) => setVolume(Number(e.target.value))} aria-label="Volume" data-tip="Volume · ↑ ↓" />
        </label>
        <button className="ar-ico" onClick={() => setExpandedAnimated(true)} aria-label="Lyrics and Now Playing" data-tip="Lyrics" disabled={!song}>
          <Svg size={20}><path d="M4 4h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9l-5 4v-4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zm3 4v2h10V8H7zm0 4v2h7v-2H7z" /></Svg>
        </button>
        <button className="ar-ico" onClick={toggleQueue} aria-label="Up next" data-tip="Up Next" disabled={!song}>
          <Svg size={20}><path d="M3 13h2v-2H3v2zm0 4h2v-2H3v2zm0-8h2V7H3v2zm4 4h14v-2H7v2zm0 4h14v-2H7v2zM7 7v2h14V7H7z" /></Svg>
        </button>
      </div>
    </header>
  )
}
