'use client'
import { useEffect } from 'react'
import { ListPlus, Trash2, X } from 'lucide-react'
import { Cover } from './Cover'
import { usePlayer } from '@/stores/player'
import { formatTime } from '@/lib/media'
import { useReorder } from '@/lib/use-reorder'
import { useLibrary } from '@/stores/library'
import { showToast } from '@/stores/toast'

export function QueuePanel() {
  const open = usePlayer((s) => s.queueOpen)
  const queue = usePlayer((s) => s.queue)
  const index = usePlayer((s) => s.index)
  const { bind, over } = useReorder((from, to) => usePlayer.getState().moveInQueue(from, to))
  const saveAsPlaylist = () => {
    const id = useLibrary.getState().createPlaylist('Saved queue', usePlayer.getState().queue)
    showToast(`Saved as “${useLibrary.getState().playlists.find((p) => p.id === id)?.name}”`)
  }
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
        <div className="queue-tools">
          <button className="btn" disabled={queue.length === 0} onClick={saveAsPlaylist}><ListPlus size={16} />Save as playlist</button>
          <button className="btn" disabled={index < 0 || index >= queue.length - 1} onClick={() => usePlayer.getState().clearUpcoming()}><Trash2 size={16} />Clear up next</button>
        </div>
        <ol>
          {queue.map((t, i) => (
            <li key={`${t.id}-${i}`} className={`${i === index ? 'is-current' : ''}${over === i ? ' is-drop' : ''}`} {...bind(i)}>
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
