/**
 * Validation for user-supplied library backups. A backup is untrusted input that is persisted and later
 * read by components (`song.title.split(...)`, `playlist.songs.map(...)`), so every nested record is
 * checked before anything is written. Pure module: type-only imports (unit-tested with node --test).
 */
import type { Song, Playlist } from '../types/music'

export interface LibraryBackup {
  playlists: Record<string, Playlist>
  history: Song[]
  likedSongs: Record<string, Song>
}

export const MAX_BACKUP_BYTES = 10 * 1024 * 1024
export const MAX_HISTORY = 200

export class BackupError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'BackupError'
  }
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

function text(rec: Record<string, unknown>, key: string, where: string, required = false): string {
  const v = rec[key]
  if (v === undefined || v === null) {
    if (required) throw new BackupError(`${where}: missing "${key}"`)
    return ''
  }
  if (typeof v !== 'string') throw new BackupError(`${where}: "${key}" must be text`)
  if (required && !v.trim()) throw new BackupError(`${where}: "${key}" is empty`)
  return v
}

export function parseSong(raw: unknown, where: string): Song {
  if (!isRecord(raw)) throw new BackupError(`${where}: not a song object`)
  const duration = raw.duration ?? 0
  if (typeof duration !== 'number' || !Number.isFinite(duration) || duration < 0) {
    throw new BackupError(`${where}: invalid duration`)
  }
  const year = raw.year
  if (year !== undefined && typeof year !== 'string') throw new BackupError(`${where}: "year" must be text`)
  return {
    id: text(raw, 'id', where, true),
    title: text(raw, 'title', where, true),
    artist: text(raw, 'artist', where),
    album: text(raw, 'album', where),
    duration,
    image: text(raw, 'image', where),
    downloadUrl: text(raw, 'downloadUrl', where),
    language: text(raw, 'language', where),
    ...(year !== undefined ? { year } : {}),
  }
}

function parsePlaylist(key: string, raw: unknown): Playlist {
  const where = `playlist "${key}"`
  if (!isRecord(raw)) throw new BackupError(`${where}: not an object`)
  if (!Array.isArray(raw.songs)) throw new BackupError(`${where}: "songs" must be a list`)
  const createdAt = raw.createdAt ?? Date.now()
  if (typeof createdAt !== 'number' || !Number.isFinite(createdAt)) throw new BackupError(`${where}: invalid createdAt`)
  return {
    // The record key is the identity the app looks playlists up by
    id: key,
    name: text(raw, 'name', where, true),
    songs: raw.songs.map((s, i) => parseSong(s, `${where} song #${i + 1}`)),
    createdAt,
  }
}

/** Throws a `BackupError` describing the first problem; otherwise returns a fully normalized backup. */
export function parseLibraryBackup(raw: unknown): LibraryBackup {
  if (!isRecord(raw)) throw new BackupError('Backup must be a JSON object')

  const playlists: Record<string, Playlist> = {}
  if (raw.playlists !== undefined) {
    if (!isRecord(raw.playlists)) throw new BackupError('"playlists" must be an object')
    for (const [key, value] of Object.entries(raw.playlists)) playlists[key] = parsePlaylist(key, value)
  }

  const likedSongs: Record<string, Song> = {}
  if (raw.likedSongs !== undefined) {
    if (!isRecord(raw.likedSongs)) throw new BackupError('"likedSongs" must be an object')
    for (const [key, value] of Object.entries(raw.likedSongs)) {
      const song = parseSong(value, `liked song "${key}"`)
      likedSongs[song.id] = song
    }
  }

  let history: Song[] = []
  if (raw.history !== undefined) {
    if (!Array.isArray(raw.history)) throw new BackupError('"history" must be a list')
    history = raw.history.slice(0, MAX_HISTORY).map((s, i) => parseSong(s, `history item #${i + 1}`))
  }

  return { playlists, history, likedSongs }
}
