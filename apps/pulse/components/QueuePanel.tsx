'use client'
import { useEffect } from 'react'
import { X } from 'lucide-react'
import { Cover } from './Cover'
import { usePlayer } from '@/stores/player'
import { formatTime } from '@/lib/media'

export function QueuePanel() {
  const open = usePlayer((s) => s.queueOpen)
  const queue = usePlayer((s) => s.queue)
  const index = usePlayer((s) => s.index)
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); usePlayer.getState().setQueueOpen(false) } }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [open])
  return (
    <>
      <div className="scrim" data-open={open} onClick={() => usePlayer.getState().setQueueOpen(false)} />
      <aside className="queue" data-open={open} aria-hidden={!open} aria-label="Queue" inert={!open}>
        <header><h2>Up next</h2><button className="icon-btn" aria-label="Close queue" onClick={() => usePlayer.getState().setQueueOpen(false)}><X size={20} /></button></header>
        <ol>
          {queue.map((t, i) => (
            <li key={`${t.id}-${i}`} className={i === index ? 'is-current' : ''}>
              <button className="queue-item" onClick={() => usePlayer.getState().jumpTo(i)}>
                <Cover src={t.cover} className="queue-art" />
                <span className="row-main"><b>{t.title}</b><i>{t.artists}</i></span>
                <span className="row-time">{t.duration ? formatTime(t.duration) : ''}</span>
              </button>
              {i !== index && <button className="icon-btn" aria-label={`Remove ${t.title}`} onClick={() => usePlayer.getState().removeAt(i)}><X size={16} /></button>}
            </li>
          ))}
        </ol>
      </aside>
    </>
  )
}
