import { sanitizeBucket, type Bucket } from './listening-stats.ts'
import { cleanName, MAX_PLAYLIST_TRACKS, type Playlist } from './playlists.ts'
import { sanitizeSettings, type Settings } from './settings.ts'
import { sanitizeTrack } from './track.ts'
import type { Track } from './types'

export interface LibraryData {
  liked: Track[]
  recent: Track[]
  playlists: Playlist[]
  settings: Settings
  /** Listening history, one bucket per month. */
  stats: Bucket[]
}

export const BACKUP_VERSION = 1
const MAX_FILE_CHARS = 25_000_000
const MAX_LIKED = 20_000
const MAX_PLAYLISTS = 500
const MAX_MONTHS = 600

export function serializeBackup(data: LibraryData, now: number): string {
  return JSON.stringify({ app: 'pulse', version: BACKUP_VERSION, exportedAt: now, ...data })
}

export type ParsedBackup = { ok: true; data: LibraryData } | { ok: false; error: string }

const tracksOf = (value: unknown, max: number): Track[] | null => {
  if (value === undefined) return []
  if (!Array.isArray(value) || value.length > max) return null
  const seen = new Set<string>()
  const out: Track[] = []
  for (const item of value) {
    const track = sanitizeTrack(item)
    if (track && !seen.has(track.id)) { seen.add(track.id); out.push(track) }
  }
  return out
}

/**
 * Reads a backup file. The whole file is validated and rebuilt into clean data first; nothing is applied until this
 * returns ok, so a bad or hostile file can never leave the library half-replaced.
 */
export function parseBackup(text: string): ParsedBackup {
  if (text.length > MAX_FILE_CHARS) return { ok: false, error: 'That file is too large to be a Pulse backup.' }
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    return { ok: false, error: 'That file is not valid JSON.' }
  }
  if (!raw || typeof raw !== 'object' || (raw as { app?: unknown }).app !== 'pulse') return { ok: false, error: 'That is not a Pulse backup.' }
  const r = raw as Record<string, unknown>
  if (typeof r.version !== 'number' || r.version > BACKUP_VERSION) return { ok: false, error: 'This backup was made by a newer version of Pulse.' }

  const liked = tracksOf(r.liked, MAX_LIKED)
  const recent = tracksOf(r.recent, 1000)
  if (!liked || !recent) return { ok: false, error: 'The backup contains more songs than Pulse supports.' }

  const rawPlaylists = r.playlists === undefined ? [] : r.playlists
  if (!Array.isArray(rawPlaylists) || rawPlaylists.length > MAX_PLAYLISTS) return { ok: false, error: 'The backup contains too many playlists.' }
  const playlists: Playlist[] = []
  const ids = new Set<string>()
  for (const p of rawPlaylists) {
    if (!p || typeof p !== 'object') continue
    const item = p as Record<string, unknown>
    const tracks = tracksOf(item.tracks, MAX_PLAYLIST_TRACKS)
    if (!tracks) return { ok: false, error: 'A playlist in the backup is too large.' }
    const id = typeof item.id === 'string' && /^[\w-]{1,40}$/.test(item.id) && !ids.has(item.id) ? item.id : `imported-${playlists.length}-${Math.abs(hash(String(item.name)))}`
    ids.add(id)
    const stamp = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : 0)
    playlists.push({ id, name: cleanName(typeof item.name === 'string' ? item.name : ''), tracks, createdAt: stamp(item.createdAt), updatedAt: stamp(item.updatedAt) })
  }
  const rawStats = r.stats === undefined ? [] : r.stats
  if (!Array.isArray(rawStats) || rawStats.length > MAX_MONTHS) return { ok: false, error: 'The listening history in the backup is not valid.' }
  const stats: Bucket[] = []
  for (const b of rawStats) {
    const bucket = sanitizeBucket(b)
    if (bucket && !stats.some((x) => x.month === bucket.month)) stats.push(bucket)
  }
  return { ok: true, data: { liked, recent, playlists, settings: sanitizeSettings(r.settings), stats } }
}

function hash(text: string): number {
  let h = 0
  for (let i = 0; i < text.length; i++) h = (h * 31 + text.charCodeAt(i)) | 0
  return h
}
