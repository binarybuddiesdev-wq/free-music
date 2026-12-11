'use client'
import { create } from 'zustand'
import { chunkRanges, totalFromContentRange } from '@/lib/download-math'
import { allSongs, clearSongs, deleteSong, putSong } from '@/lib/offline-db'
import { dropAllOfflineUrls, dropOfflineUrl, setOfflineUrl } from '@/lib/offline-urls'
import { sanitizeTrack } from '@/lib/track'
import type { Track } from '@/lib/types'
import { downloadAllowed } from '@/lib/settings'
import { useSettings } from './settings'
import { showToast } from './toast'

const CHUNK = 1024 * 1024
const MAX_BYTES = 200 * 1024 * 1024

export interface DownloadedSong { track: Track; bytes: number; savedAt: number }

interface DownloadsState {
  ready: boolean
  songs: Record<string, DownloadedSong>
  /** 0..1 for songs being downloaded now or waiting. */
  progress: Record<string, number>
  /** Titles of songs being downloaded, for the progress list. */
  titles: Record<string, string>
  hydrate: () => Promise<void>
  download: (track: Track) => void
  cancel: (id: string) => void
  remove: (id: string) => Promise<void>
  removeAll: () => Promise<void>
}

const queue: Track[] = []
const aborters = new Map<string, AbortController>()
let working = false

async function fetchWhole(id: string, signal: AbortSignal, onProgress: (fraction: number) => void): Promise<Blob> {
  const parts: ArrayBuffer[] = []
  let total: number | null = null
  let mime = ''
  let received = 0
  const get = async (start: number, end: number): Promise<void> => {
    const res = await fetch(`/api/stream?id=${id}`, { headers: { Range: `bytes=${start}-${end}` }, signal })
    if (!res.ok && res.status !== 206) throw new Error('The song could not be downloaded')
    total ??= totalFromContentRange(res.headers.get('content-range'))
    mime ||= res.headers.get('content-type') ?? ''
    const buf = await res.arrayBuffer()
    parts.push(buf)
    received += buf.byteLength
    if (total) onProgress(Math.min(1, received / total))
  }
  await get(0, CHUNK - 1)
  if (!total) throw new Error('The song size is unknown')
  if (total > MAX_BYTES) throw new Error('That file is too large to save')
  for (const [start, end] of chunkRanges(total, CHUNK).slice(1)) await get(start, end)
  if (received !== total) throw new Error('The download was incomplete')
  return new Blob(parts, { type: mime || 'audio/mp4' })
}

export const useDownloads = create<DownloadsState>()((set, get) => {
  const finish = (id: string) => set((s) => { const progress = { ...s.progress }; const titles = { ...s.titles }; delete progress[id]; delete titles[id]; return { progress, titles } })

  async function pump(): Promise<void> {
    if (working) return
    working = true
    try {
      for (let track = queue.shift(); track; track = queue.shift()) {
        const controller = aborters.get(track.id)
        if (!controller || controller.signal.aborted) { finish(track.id); continue }
        try {
          const blob = await fetchWhole(track.id, controller.signal, (f) => set((s) => ({ progress: { ...s.progress, [track.id]: f } })))
          const savedAt = Date.now()
          await putSong({ id: track.id, track, blob, bytes: blob.size, savedAt })
          setOfflineUrl(track.id, blob)
          set((s) => ({ songs: { ...s.songs, [track.id]: { track, bytes: blob.size, savedAt } } }))
        } catch (err) {
          if (!controller.signal.aborted) showToast(`Could not download “${track.title}”${err instanceof Error && err.message ? `: ${err.message}` : ''}`)
        } finally {
          aborters.delete(track.id)
          finish(track.id)
        }
      }
    } finally {
      working = false
    }
  }

  return {
    ready: false,
    songs: {},
    progress: {},
    titles: {},
    hydrate: async () => {
      if (get().ready) return
      try {
        const stored = await allSongs()
        const songs: Record<string, DownloadedSong> = {}
        for (const row of stored) {
          const track = sanitizeTrack(row.track)
          if (!track || !(row.blob instanceof Blob)) continue
          songs[track.id] = { track, bytes: row.bytes, savedAt: row.savedAt }
          setOfflineUrl(track.id, row.blob)
        }
        set({ songs, ready: true })
      } catch {
        set({ ready: true }) // storage unavailable (private mode): the app still works online
      }
    },
    download: (track) => {
      const s = get()
      if (s.songs[track.id] || aborters.has(track.id)) return
      const connection = (navigator as Navigator & { connection?: { saveData?: boolean; type?: string } }).connection
      if (!downloadAllowed(useSettings.getState().wifiOnlyDownloads, connection)) { showToast('Downloads are paused on mobile data. Change this in Settings.'); return }
      aborters.set(track.id, new AbortController())
      queue.push(track)
      set((st) => ({ progress: { ...st.progress, [track.id]: 0 }, titles: { ...st.titles, [track.id]: track.title } }))
      void pump()
    },
    cancel: (id) => { aborters.get(id)?.abort(); finish(id) },
    remove: async (id) => {
      dropOfflineUrl(id)
      set((s) => { const songs = { ...s.songs }; delete songs[id]; return { songs } })
      try { await deleteSong(id) } catch { showToast('Could not remove the download') }
    },
    removeAll: async () => {
      for (const c of aborters.values()) c.abort()
      dropAllOfflineUrls()
      set({ songs: {}, progress: {}, titles: {} })
      try { await clearSongs() } catch { showToast('Could not clear the downloads') }
    },
  }
})
