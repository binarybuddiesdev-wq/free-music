'use client'
import { useRef, useState } from 'react'
import { isSongDownloaded, saveOfflineSong } from '@/lib/offline-storage'
import { downloadBatch, describeBatch, type BatchProgress } from '@/lib/download-batch'
import { showToast } from '@/components/ui/Toast'
import { tap } from '@/lib/haptics'
import type { Song } from '@/types/music'

/** Saves every song of a list for offline playback, with live progress and a cancel. */
export function DownloadAllButton({ songs }: { songs: Song[] }) {
  const [progress, setProgress] = useState<BatchProgress | null>(null)
  const controllerRef = useRef<AbortController | null>(null)
  const running = progress !== null

  if (songs.length === 0) return null

  const start = async () => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      showToast('You are offline — connect to download songs')
      return
    }
    const controller = new AbortController()
    controllerRef.current = controller
    setProgress({ done: 0, total: songs.length, failed: 0, skipped: 0 })
    const result = await downloadBatch(songs, {
      isDownloaded: isSongDownloaded,
      download: saveOfflineSong,
      onProgress: setProgress,
      signal: controller.signal,
    })
    controllerRef.current = null
    setProgress(null)
    tap('success')
    showToast(controller.signal.aborted ? `Download cancelled — ${describeBatch(result)}` : describeBatch(result))
  }

  return (
    <button
      onClick={running ? () => controllerRef.current?.abort() : start}
      className="hover-bg"
      aria-label={running ? 'Cancel downloads' : 'Download all for offline'}
      style={{ background: 'transparent', color: 'var(--text-primary)', border: '1px solid var(--border)', borderRadius: 20, padding: '8px 16px', fontSize: '0.8125rem', fontWeight: 600, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6 }}
    >
      <svg viewBox="0 0 24 24" fill="currentColor" width="16" height="16"><path d="M19 9h-4V3H9v6H5l7 7 7-7zM5 18v2h14v-2H5z" /></svg>
      {running ? `Downloading ${progress.done}/${progress.total} — Cancel` : 'Download all'}
    </button>
  )
}
