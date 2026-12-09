'use client'
import { FadeImage } from '@/components/ui/FadeImage'
import { useRef, useState, forwardRef } from 'react'
import { usePlayerStore } from '@/stores/player.store'
import { useQueueStore } from '@/stores/queue.store'
import { useLibraryStore } from '@/stores/library.store'
import { useUIStore } from '@/stores/ui.store'
import { ContextMenu } from '@/components/ui/ContextMenu'
import { formatDuration, sizedImage } from '@/lib/utils'
import { classifySwipe } from '@/lib/swipe'
import { tap } from '@/lib/haptics'
import { setExpandedAnimated } from '@/components/player/expand'

export function MiniPlayer() {
  const currentSong = usePlayerStore((s) => s.currentSong)
  const isPlaying = usePlayerStore((s) => s.isPlaying)
  const isLoading = usePlayerStore((s) => s.isLoading)
  const togglePlay = usePlayerStore((s) => s.togglePlay)
  const next = usePlayerStore((s) => s.next)
  const prev = usePlayerStore((s) => s.prev)
  const isExpanded = usePlayerStore((s) => s.isExpanded)
  const shuffleOn = useQueueStore((s) => s.shuffleOn)
  const toggleShuffle = useQueueStore((s) => s.toggleShuffle)
  const repeatMode = useQueueStore((s) => s.repeatMode)
  const toggleRepeat = useQueueStore((s) => s.toggleRepeat)
  const toggleLike = useLibraryStore((s) => s.toggleLike)
  const liked = useLibraryStore((s) => (currentSong ? Boolean(s.likedSongs[currentSong.id]) : false))
  const toggleQueue = useUIStore((s) => s.toggleQueue)

  const moreRef = useRef<HTMLButtonElement>(null)
  const swipeRef = useRef<{ x: number; y: number; t: number } | null>(null)
  // A swipe must not also be handled as a tap that expands the player
  const swallowClickRef = useRef(false)
  const [ctx, setCtx] = useState<{ x: number; y: number } | null>(null)

  if (!currentSong) return null

  const subtitle = [currentSong.artist, currentSong.album, currentSong.year].filter(Boolean).join(' • ')

  return (
  <>
    <div className="mini-player" data-playing={isPlaying ? 'true' : 'false'} style={{
      position: 'fixed', left: 0, right: 0, bottom: 0, zIndex: 40,
      background: 'var(--bg-surface)', borderTop: '1px solid var(--border)', userSelect: 'none',
      transition: 'background-color .2s ease, border-color .2s ease',
      paddingBottom: 'max(0px, env(safe-area-inset-bottom))',
    }}>
      {/* ── Red progress bar — sits at top edge of player ── */}
      <MiniProgressBar />

      {/* ── Main bar ── */}
      <div style={{ height: 64, display: 'flex', alignItems: 'center', padding: '0 20px', gap: 8 }}>

        {/* ── LEFT: prev / play / next + timestamp ── */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 2, flexShrink: 0 }}>
          <IcoBtn onClick={() => { tap(); prev() }} title="Previous">
            <svg viewBox="0 0 24 24" fill="currentColor" width="22" height="22"><path d="M6 6h2v12H6zm3.5 6 8.5 6V6z"/></svg>
          </IcoBtn>
          <button
            onClick={() => { tap('medium'); togglePlay() }}
            title={isPlaying ? 'Pause' : 'Play'}
            className="hover-bg"
            aria-label={isPlaying ? 'Pause' : 'Play'}
            style={{ background: 'transparent', border: 0, cursor: 'pointer', color: 'var(--text-primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 4 }}
          >
            {isLoading ? (
              <div style={{ width: 22, height: 22, border: '2px solid var(--border)', borderTop: '2px solid var(--text-primary)', borderRadius: '50%', animation: 'spin 0.8s linear infinite', margin: '3px' }} />
            ) : isPlaying ? (
              <svg viewBox="0 0 24 24" fill="currentColor" width="28" height="28"><path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z"/></svg>
            ) : (
              <svg viewBox="0 0 24 24" fill="currentColor" width="28" height="28"><path d="M8 5v14l11-7z"/></svg>
            )}
          </button>
          <IcoBtn onClick={() => { tap(); next() }} title="Next">
            <svg viewBox="0 0 24 24" fill="currentColor" width="22" height="22"><path d="M6 18l8.5-6L6 6v12zM16 6v12h2V6h-2z"/></svg>
          </IcoBtn>
          <PlaybackTime />
        </div>

        {/* ── CENTER: thumbnail + title + artist•album•year ── */}
        <div
          style={{ flex: 1, alignSelf: 'stretch', display: 'flex', alignItems: 'center', gap: 10, justifyContent: 'center', minWidth: 0, padding: '0 24px', cursor: 'pointer', touchAction: 'pan-y' }}
          onClick={() => {
            if (swallowClickRef.current) {
              swallowClickRef.current = false
              return
            }
            setExpandedAnimated(!isExpanded)
          }}
          onPointerDown={(e) => {
            if (e.pointerType === 'mouse') return
            swipeRef.current = { x: e.clientX, y: e.clientY, t: e.timeStamp }
          }}
          onPointerCancel={() => { swipeRef.current = null }}
          onPointerUp={(e) => {
            const start = swipeRef.current
            swipeRef.current = null
            if (!start) return
            const dir = classifySwipe({ dx: e.clientX - start.x, dy: e.clientY - start.y, dt: e.timeStamp - start.t })
            if (!dir) return
            swallowClickRef.current = true
            // The flag only guards the click that immediately follows this pointer-up
            window.setTimeout(() => { swallowClickRef.current = false }, 0)
            if (dir === 'left') { tap(); next() }
            else if (dir === 'right') { tap(); prev() }
            else if (dir === 'up') setExpandedAnimated(true)
          }}
        >
          <div style={{ width: 40, height: 40, borderRadius: 3, overflow: 'hidden', flexShrink: 0, position: 'relative', background: 'var(--panel-bg)', viewTransitionName: isExpanded ? 'none' : 'player-art' }}>
            {currentSong.image && <FadeImage src={sizedImage(currentSong.image, 150)} alt={currentSong.title} fill sizes="40px" style={{ objectFit: 'cover' }} unoptimized />}
          </div>
          <div style={{ minWidth: 0, textAlign: 'center' }}>
            <div style={{ fontSize: '0.8125rem', fontWeight: 500, color: 'var(--text-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {currentSong.title}
            </div>
            {subtitle && (
              <div style={{ fontSize: '0.6875rem', color: 'var(--text-secondary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', marginTop: 2 }}>
                {subtitle}
              </div>
            )}
          </div>
        </div>

        {/* ── RIGHT: like · dislike · more · volume · repeat · shuffle · expand ── */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 0, flexShrink: 0 }}>
<IcoBtn onClick={() => { tap(liked ? 'light' : 'success'); toggleLike(currentSong) }} title={liked ? 'Unlike' : 'Like'} active={liked}>
            <svg viewBox="0 0 24 24" fill="currentColor" width="20" height="20"><path d="M1 21h4V9H1v12zm22-11c0-1.1-.9-2-2-2h-6.31l.95-4.57.03-.32c0-.41-.17-.79-.44-1.06L14.17 1 7.59 7.59C7.22 7.95 7 8.45 7 9v10c0 1.1.9 2 2 2h9c.83 0 1.54-.5 1.84-1.22l3.02-7.05c.09-.23.14-.47.14-.73v-1.91l-.01-.01L23 10z"/></svg>
          </IcoBtn>
          <IcoBtn
            ref={moreRef}
            onClick={() => {
              const rect = moreRef.current?.getBoundingClientRect()
              if (rect) setCtx({ x: rect.left, y: rect.top - 8 })
            }}
            title="More options"
          >
            <svg viewBox="0 0 24 24" fill="currentColor" width="20" height="20"><path d="M12 8c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zm0 2c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm0 6c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2z"/></svg>
          </IcoBtn>
          {/* Repeat — shows "1" badge when in repeat-one mode */}
          <span className="mp-hide-mid" style={{ display: 'inline-flex' }}>
          <IcoBtn active={repeatMode !== 'none'} onClick={toggleRepeat} title={repeatMode === 'none' ? 'Repeat off' : repeatMode === 'all' ? 'Repeat all' : 'Repeat one'}>
            <div style={{ position: 'relative', display: 'flex' }}>
              <svg viewBox="0 0 24 24" fill="currentColor" width="20" height="20"><path d="M7 7h10v3l4-4-4-4v3H5v6h2V7zm10 10H7v-3l-4 4 4 4v-3h12v-6h-2v4z"/></svg>
              {repeatMode === 'one' && (
                <span style={{ position: 'absolute', top: -5, right: -5, fontSize: '0.5rem', fontWeight: 800, color: '#fff', background: 'var(--accent-strong)', borderRadius: 3, padding: '0 2px', lineHeight: '12px' }}>1</span>
              )}
            </div>
          </IcoBtn>
        </span>

          <span className="mp-hide-mid" style={{ display: 'inline-flex' }}>
          <IcoBtn active={shuffleOn} onClick={toggleShuffle} title={shuffleOn ? 'Shuffle on' : 'Shuffle off'}>
            <div style={{ position: 'relative', display: 'flex' }}>
              <svg viewBox="0 0 24 24" fill="currentColor" width="20" height="20"><path d="M10.59 9.17L5.41 4 4 5.41l5.17 5.17 1.42-1.41zM14.5 4l2.04 2.04L4 18.59 5.41 20 17.96 7.46 20 9.5V4h-5.5zm.33 9.41-1.41 1.41 3.13 3.13L14.5 20H20v-5.5l-2.04 2.04-3.13-3.13z"/></svg>
              {shuffleOn && (
                <span style={{ position: 'absolute', bottom: -4, left: '50%', transform: 'translateX(-50%)', width: 4, height: 4, borderRadius: '50%', background: 'var(--text-primary)' }} />
              )}
            </div>
          </IcoBtn>
        </span>
          {/* Expand/collapse arrow */}
          <IcoBtn onClick={toggleQueue} title="Open queue">
            <svg viewBox="0 0 24 24" fill="currentColor" width="20" height="20"><path d="M3 18h18v-2H3v2zm0-5h18v-2H3v2zm0-7v2h18V6H3z"/></svg>
          </IcoBtn>
          <IcoBtn onClick={() => setExpandedAnimated(!isExpanded)} title={isExpanded ? 'Minimize player' : 'Expand player'}>
            {isExpanded
              ? <svg viewBox="0 0 24 24" fill="currentColor" width="22" height="22"><path d="M7.41 8.59L12 13.17l4.59-4.58L18 10l-6 6-6-6 1.41-1.41z"/></svg>
              : <svg viewBox="0 0 24 24" fill="currentColor" width="22" height="22"><path d="M7.41 15.41L12 10.83l4.59 4.58L18 14l-6-6-6 6 1.41 1.41z"/></svg>
            }
          </IcoBtn>
        </div>
      </div>
    </div>

    {ctx && currentSong && (
      <ContextMenu song={currentSong} x={ctx.x} y={ctx.y} onClose={() => setCtx(null)} />
    )}
  </>
  )
}

/** Owns the ~4 Hz progress subscription so the rest of the mini player doesn't re-render. */
export function MiniProgressBar() {
  const progress = usePlayerStore((s) => s.progress)
  const duration = usePlayerStore((s) => s.duration)
  const seek = usePlayerStore((s) => s.seek)
  const barRef = useRef<HTMLDivElement>(null)
  const isDraggingRef = useRef(false)
  const [isDragging, setIsDragging] = useState(false)
  const pct = duration ? Math.min(100, (progress / duration) * 100) : 0

  function seekFromClientX(clientX: number) {
    if (!barRef.current || !duration) return
    const rect = barRef.current.getBoundingClientRect()
    const fraction = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width))
    seek(fraction * duration)
  }

  function handlePointerDown(e: React.PointerEvent<HTMLDivElement>) {
    if (!duration) return
    isDraggingRef.current = true
    setIsDragging(true)
    try {
      e.currentTarget.setPointerCapture(e.pointerId)
    } catch {
      // Pointer already released or unsupported: dragging still works without capture
    }
    seekFromClientX(e.clientX)
  }

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (!isDraggingRef.current) return
    seekFromClientX(e.clientX)
  }

  function handlePointerUp(e: React.PointerEvent<HTMLDivElement>) {
    if (isDraggingRef.current) {
      isDraggingRef.current = false
      setIsDragging(false)
      try {
        e.currentTarget.releasePointerCapture(e.pointerId)
      } catch {
        // Capture was never taken or is already gone
      }
    }
  }

  return (
    <div
      ref={barRef}
      className={isDragging ? 'mp-progress is-dragging' : 'mp-progress'}
      role="slider"
      aria-label="Playback progress"
      aria-valuemin={0}
      aria-valuemax={Math.round(duration || 0)}
      aria-valuenow={Math.round(progress || 0)}
      aria-valuetext={`${formatDuration(progress)} of ${formatDuration(duration)}`}
      tabIndex={0}
      onKeyDown={(e) => {
        if (!duration) return
        const step = e.key === 'ArrowRight' ? 5 : e.key === 'ArrowLeft' ? -5 : 0
        if (step === 0) return
        // Handled here: stop the global shortcut from seeking a second time and the page from scrolling
        e.preventDefault()
        e.stopPropagation()
        seek(Math.min(duration, Math.max(0, progress + step)))
      }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
    >
      <div className="mp-progress-track">
        {/* transform instead of width: no layout per tick, and the 4 Hz updates glide */}
        <div className="mp-progress-fill" style={{ transform: `scaleX(${pct / 100})` }} />
        <div className="mp-progress-thumb" style={{ left: `${pct}%` }} />
      </div>
    </div>
  )
}

/** Re-renders once per second (whole seconds), not on every progress tick. */
function PlaybackTime() {
  const seconds = usePlayerStore((s) => Math.floor(s.progress))
  const duration = usePlayerStore((s) => s.duration)
  return (
    <span className="mp-hide-mid" style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', whiteSpace: 'nowrap', marginLeft: 6, fontVariantNumeric: 'tabular-nums', letterSpacing: .2 }}>
      {formatDuration(seconds)}&nbsp;/&nbsp;{formatDuration(duration)}
    </span>
  )
}

const IcoBtn = forwardRef<HTMLButtonElement, { onClick?: () => void; children: React.ReactNode; title?: string; active?: boolean }>(
  function IcoBtn({ onClick, children, title, active }, ref) {
    return (
      <button
        ref={ref}
        onClick={onClick}
        title={title}
        aria-label={title}
        className="hover-bg hover-text"
        style={{
          background: 'transparent', border: 0, padding: 9, borderRadius: '50%',
          color: active ? 'var(--accent)' : 'var(--text-secondary)',
          cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
          flexShrink: 0,
        }}
      >
        {children}
      </button>
    )
  }
)
