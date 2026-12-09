'use client'
import { FadeImage } from '@/components/ui/FadeImage'
import { usePlayerStore } from '@/stores/player.store'
import { useQueueStore } from '@/stores/queue.store'
import { useUIStore } from '@/stores/ui.store'
import { MiniProgressBar } from '@/components/player/MiniPlayer'
import { setExpandedAnimated } from '@/components/player/expand'
import { sizedImage } from '@/lib/utils'
import { tap } from '@/lib/haptics'
import { ListMusic, MessageSquareQuote, Music2, PanelLeft, Pause, Play, Repeat, Repeat1, Shuffle, SkipBack, SkipForward } from 'lucide-react'

/** Top bar: transport on the left, the "now playing" lozenge in the middle, lyrics and queue on the right. */
export function AriaTopBar() {
  const song = usePlayerStore((s) => s.currentSong)
  const isPlaying = usePlayerStore((s) => s.isPlaying)
  const isLoading = usePlayerStore((s) => s.isLoading)
  const isExpanded = usePlayerStore((s) => s.isExpanded)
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
        <PanelLeft size={20} strokeWidth={1.9} aria-hidden="true" />
      </button>
      <div className="ar-transport">
        <button className={`ar-ico ar-opt${shuffleOn ? ' is-on' : ''}`} onClick={toggleShuffle} aria-label="Shuffle" data-tip="Shuffle · S" aria-pressed={shuffleOn} disabled={!song}>
          <Shuffle size={18} strokeWidth={2} aria-hidden="true" />
        </button>
        <button className="ar-ico" onClick={() => { tap(); prev() }} aria-label="Previous" data-tip="Previous · Shift+P" disabled={!song}>
          <SkipBack size={22} fill="currentColor" strokeWidth={1.5} aria-hidden="true" />
        </button>
        <button className="ar-ico ar-play" onClick={() => { tap('medium'); togglePlay() }} aria-label={isPlaying ? 'Pause' : 'Play'} data-tip={isPlaying ? 'Pause · Space' : 'Play · Space'} disabled={!song}>
          {isLoading ? <span className="ar-spin" /> : isPlaying
            ? <Pause size={28} fill="currentColor" strokeWidth={1.5} aria-hidden="true" />
            : <Play size={28} fill="currentColor" strokeWidth={1.5} aria-hidden="true" />}
        </button>
        <button className="ar-ico" onClick={() => { tap(); next() }} aria-label="Next" data-tip="Next · Shift+N" disabled={!song}>
          <SkipForward size={22} fill="currentColor" strokeWidth={1.5} aria-hidden="true" />
        </button>
        <button className={`ar-ico ar-opt${repeatMode !== 'none' ? ' is-on' : ''}`} onClick={toggleRepeat} aria-label="Repeat" data-tip="Repeat · R" aria-pressed={repeatMode !== 'none'} disabled={!song}>
          {repeatMode === 'one' ? <Repeat1 size={18} strokeWidth={2} aria-hidden="true" /> : <Repeat size={18} strokeWidth={2} aria-hidden="true" />}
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
            <Music2 size={18} strokeWidth={1.8} />
          </div>
        )}
      </div>

      <div className="ar-right">
        <button className="ar-ico" onClick={() => setExpandedAnimated(true)} aria-label="Lyrics and Now Playing" data-tip="Lyrics" disabled={!song}>
          <MessageSquareQuote size={20} strokeWidth={1.9} aria-hidden="true" />
        </button>
        <button className="ar-ico" onClick={toggleQueue} aria-label="Up next" data-tip="Up Next" disabled={!song}>
          <ListMusic size={20} strokeWidth={1.9} aria-hidden="true" />
        </button>
      </div>
    </header>
  )
}
