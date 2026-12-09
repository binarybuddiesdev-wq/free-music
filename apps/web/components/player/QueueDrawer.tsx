'use client'
import { useState, useEffect, useRef } from 'react'
import { DndContext, closestCenter, KeyboardSensor, PointerSensor, useSensor, useSensors, DragEndEvent } from '@dnd-kit/core'
import { SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { useQueueStore } from '@/stores/queue.store'
import { useUIStore } from '@/stores/ui.store'
import { usePlayerStore } from '@/stores/player.store'
import { useSettingsStore } from '@/stores/settings.store'
import { ContextMenu } from '@/components/ui/ContextMenu'
import { useDialogFocus } from '@/components/ui/useDialogFocus'
import { formatDuration, sizedImage } from '@/lib/utils'
import type { Song } from '@/types/music'
import { FadeImage } from '@/components/ui/FadeImage'

function SortableQueueItem({
  song,
  index,
  isCurrent,
  isPlaying,
  canRemove,
  onPlay,
  onRemove,
  onContextMenu,
}: {
  song: Song
  index: number
  isCurrent: boolean
  isPlaying: boolean
  canRemove: boolean
  onPlay: () => void
  onRemove: () => void
  onContextMenu: (e: React.MouseEvent, song: Song) => void
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: song.id })
  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  }

  return (
    <div ref={setNodeRef} style={style} {...attributes} {...listeners}>
      <div
        role="button"
        tabIndex={0}
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 12,
          padding: '8px 12px',
          borderRadius: 6,
          cursor: 'pointer',
          background: isCurrent ? 'var(--panel-bg)' : 'transparent',
          transition: 'background .1s',
        }}
        className="hover-bg"
        onClick={onPlay}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onPlay() } }}
        onContextMenu={e => onContextMenu(e, song)}
      >
        <button
          style={{
            width: 28, height: 28, borderRadius: 4, border: 'none', background: 'var(--panel-bg)',
            color: 'var(--text-primary)', cursor: 'grab', display: 'flex', alignItems: 'center', justifyContent: 'center',
            flexShrink: 0, padding: 0,
          }}
          aria-label="Drag to reorder"
        >
          <svg viewBox="0 0 24 24" fill="currentColor" width="14" height="14">
            <path d="M10 9h4V6h3l-5-5-5 5h3v3zm-1 1H6v2l-5 5 5 5v-3h3v-4zm14 2l-5-5v3h-3v4h3v3l5-5zm-9 3h-4v3H7l5 5 5-5v-3h-3v-3z"/>
          </svg>
        </button>

        <div style={{ width: 36, textAlign: 'right', color: isCurrent ? 'var(--accent)' : 'var(--text-tertiary)', fontSize: '0.75rem', fontWeight: isCurrent ? 700 : 400 }}>
          {isCurrent && isPlaying ? (
            <svg viewBox="0 0 24 24" fill="var(--accent)" width="16" height="16" style={{ marginLeft: 'auto' }}>
              <path d="M12 3v10.55c-.59-.34-1.27-.55-2-.55-2.21 0-4 1.79-4 4s1.79 4 4 4 4-1.79 4-4V7h4V3h-6z" />
            </svg>
          ) : index + 1}
        </div>

        <div style={{ position: 'relative', width: 40, height: 40, borderRadius: 3, overflow: 'hidden', background: 'var(--panel-bg)', flexShrink: 0 }}>
          {song.image && <FadeImage src={sizedImage(song.image, 150)} alt={song.title} fill sizes="40px" style={{ objectFit: 'cover' }} unoptimized />}
        </div>

        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: '0.8125rem', color: isCurrent ? 'var(--accent)' : 'var(--text-primary)', fontWeight: isCurrent ? 600 : 400, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {song.title}
          </div>
          <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{song.artist}</div>
        </div>

        <div style={{ fontSize: '0.75rem', color: 'var(--text-tertiary)', flexShrink: 0 }}>{formatDuration(song.duration)}</div>

        {canRemove && (
          <button
            onClick={(e) => { e.stopPropagation(); onRemove() }}
            style={{ width: 28, height: 28, borderRadius: '50%', background: 'transparent', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', opacity: 0.7, transition: 'opacity .15s, color .15s' }}
            className="hover-accent"
            title="Remove from queue"
            aria-label={`Remove ${song.title} from queue`}
          >
            <svg viewBox="0 0 24 24" fill="currentColor" width="16" height="16"><path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/></svg>
          </button>
        )}
      </div>
    </div>
  )
}

const isFullScreenViewport = () => window.matchMedia('(max-width: 767px)').matches

/** How many queue rows are mounted at once. */
const QUEUE_WINDOW = 150

export function QueueDrawer() {
  const queue = useQueueStore((s) => s.queue)
  const shuffledQueue = useQueueStore((s) => s.shuffledQueue)
  const qIndex = useQueueStore((s) => s.qIndex)
  const shuffleOn = useQueueStore((s) => s.shuffleOn)
  const setQueue = useQueueStore((s) => s.setQueue)
  const moveItem = useQueueStore((s) => s.moveItem)
  const removeAt = useQueueStore((s) => s.removeAt)
  const playQueueIndex = usePlayerStore((s) => s.playQueueIndex)
  const isPlaying = usePlayerStore((s) => s.isPlaying)
  const autoplay = useSettingsStore((s) => s.autoplay)
  const setAutoplay = useSettingsStore((s) => s.setAutoplay)
  const queueOpen = useUIStore((s) => s.queueOpen)
  const setQueueOpen = useUIStore((s) => s.setQueueOpen)
  const [ctx, setCtx] = useState<{ x: number; y: number; song: Song } | null>(null)
  const [mounted, setMounted] = useState(false)

  // qIndex always indexes the active list (see lib/queue-logic.ts)
  const activeQueue = shuffleOn && shuffledQueue.length > 0 ? shuffledQueue : queue
  const activeIndex = qIndex

  // A queue can hold a whole library. Only a window around the current song is mounted (sortable rows are
  // costly); "Show more" grows it. Drag and drop still maps ids to real positions in the full queue.
  const [shown, setShown] = useState(QUEUE_WINDOW)
  const windowStart = Math.max(0, Math.min(activeIndex - 5, activeQueue.length - shown))
  const windowEnd = Math.min(activeQueue.length, windowStart + shown)
  const visibleQueue = activeQueue.length > shown ? activeQueue.slice(windowStart, windowEnd) : activeQueue

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event
    if (!over || active.id === over.id) return
    const oldIndex = activeQueue.findIndex((s) => s.id === active.id)
    const newIndex = activeQueue.findIndex((s) => s.id === over.id)
    if (oldIndex === -1 || newIndex === -1) return
    moveItem(oldIndex, newIndex)
  }

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  )

  useEffect(() => {
    setMounted(true)
  }, [])

  // A dialog for keyboard/screen-reader users; Tab is only confined when the drawer covers the screen
  const drawerRef = useRef<HTMLElement>(null)
  useDialogFocus(drawerRef, mounted && queueOpen, { trap: isFullScreenViewport })

  // Escape closes the drawer, like every other transient panel in the app
  useEffect(() => {
    if (!queueOpen) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented) setQueueOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [queueOpen, setQueueOpen])

  if (!mounted || !queueOpen) return null

  return (
    <aside
      ref={drawerRef}
      role="dialog"
      aria-label="Up next queue"
      className="fade-in queue-drawer"
      style={{
        position: 'fixed',
        top: 56,
        right: 0,
        bottom: 'var(--player-inset)',
        width: 420,
        maxWidth: '100vw',
        zIndex: 36,
        background: 'var(--bg-surface)',
        borderLeft: '1px solid var(--border)',
        display: 'flex',
        flexDirection: 'column',
        boxShadow: '-24px 0 48px rgba(0,0,0,.3)',
      }}
    >
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '16px 20px', borderBottom: '1px solid var(--border)', flexShrink: 0,
      }}>
        <h2 style={{ fontSize: '1rem', fontWeight: 600, color: 'var(--text-primary)', letterSpacing: '.3px' }}>
          Up Next ({activeQueue.length})
        </h2>
        <div style={{ display: 'flex', gap: 8 }}>
          {activeQueue.length > 0 && (
            <button
              onClick={() => { setQueue([], 0) }}
              style={{ background: 'transparent', border: '1px solid var(--border)', color: 'var(--text-secondary)', borderRadius: 20, padding: '6px 12px', fontSize: '0.75rem', cursor: 'pointer' }}
            >
              Clear
            </button>
          )}
          <button
            onClick={() => setQueueOpen(false)}
            style={{ width: 36, height: 36, borderRadius: '50%', background: 'transparent', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
            className="hover-bg"
            aria-label="Close queue"
          >
            <svg viewBox="0 0 24 24" fill="currentColor" width="20" height="20"><path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/></svg>
          </button>
        </div>
      </div>

      {/* Autoplay Bar */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '10px 16px',
        background: 'var(--panel-bg)',
        borderBottom: '1px solid var(--border)',
        flexShrink: 0,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <svg viewBox="0 0 24 24" fill="currentColor" width="18" height="18" style={{ color: autoplay ? 'var(--accent)' : 'var(--text-tertiary)' }}>
            <path d="M12 4V1L8 5l4 4V6c3.31 0 6 2.69 6 6 0 1.01-.25 1.97-.7 2.8l1.46 1.46A7.93 7.93 0 0020 12c0-4.42-3.58-8-8-8zm0 14c-3.31 0-6-2.69-6-6 0-1.01.25-1.97.7-2.8L5.24 7.74A7.93 7.93 0 004 12c0 4.42 3.58 8 8 8v3l4-4-4-4v3z"/>
          </svg>
          <div>
            <div style={{ fontSize: '0.8125rem', fontWeight: 500, color: 'var(--text-primary)' }}>Autoplay similar songs</div>
            <div style={{ fontSize: '0.6875rem', color: 'var(--text-tertiary)' }}>{autoplay ? 'Playing infinitely' : 'Stops when queue ends'}</div>
          </div>
        </div>
        <button
          onClick={() => setAutoplay(!autoplay)}
          style={{
            width: 40,
            height: 22,
            borderRadius: 11,
            border: 'none',
            background: autoplay ? 'var(--accent)' : 'rgba(128,128,128,.35)',
            cursor: 'pointer',
            position: 'relative',
            transition: 'background .15s',
            flexShrink: 0,
          }}
          aria-pressed={autoplay}
          title={autoplay ? 'Disable autoplay' : 'Enable autoplay'}
        >
          <span style={{
            position: 'absolute',
            top: 2,
            left: autoplay ? 20 : 2,
            width: 18,
            height: 18,
            borderRadius: '50%',
            background: '#fff',
            boxShadow: '0 1px 3px rgba(0,0,0,.3)',
            transition: 'left .15s',
          }} />
        </button>
      </div>

      {activeQueue.length === 0 ? (
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: 'var(--text-tertiary)', gap: 12, padding: '0 20px', textAlign: 'center' }}>
          <div style={{ fontSize: '3rem' }}>🎵</div>
          <div style={{ fontSize: '0.875rem' }}>Queue is empty</div>
          <div style={{ fontSize: '0.75rem' }}>Play something to fill it up</div>
        </div>
      ) : (
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={handleDragEnd}
        >
          <SortableContext items={visibleQueue.map(s => s.id)} strategy={verticalListSortingStrategy}>
            <div style={{ flex: 1, overflowY: 'auto', padding: '8px 12px 80px', scrollbarWidth: 'none' }}>
              {windowStart > 0 && (
                <button className="queue-more" onClick={() => setShown((n) => n + QUEUE_WINDOW)}>
                  {windowStart} earlier {windowStart === 1 ? 'song' : 'songs'} · Show more
                </button>
              )}
              {visibleQueue.map((song, j) => {
                const i = visibleQueue === activeQueue ? j : windowStart + j
                return (
                  <SortableQueueItem
                    key={song.id}
                    song={song}
                    index={i}
                    isCurrent={i === activeIndex}
                    isPlaying={isPlaying && i === activeIndex}
                    canRemove={i !== activeIndex}
                    onPlay={() => playQueueIndex(i)}
                    onRemove={() => removeAt(i)}
                    onContextMenu={(e, s) => setCtx({ x: e.clientX, y: e.clientY, song: s })}
                  />
                )
              })}
              {windowEnd < activeQueue.length && (
                <button className="queue-more" onClick={() => setShown((n) => n + QUEUE_WINDOW)}>
                  {activeQueue.length - windowEnd} more {activeQueue.length - windowEnd === 1 ? 'song' : 'songs'} · Show more
                </button>
              )}
            </div>
          </SortableContext>
        </DndContext>
      )}

      {ctx && (
        <ContextMenu
          song={ctx.song}
          x={ctx.x}
          y={ctx.y}
          onClose={() => setCtx(null)}
        />
      )}
    </aside>
  )
}