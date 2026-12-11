import type { Track } from './types'

export interface Playlist {
  id: string
  name: string
  tracks: Track[]
  createdAt: number
  updatedAt: number
}

export const MAX_PLAYLIST_NAME = 80
export const MAX_PLAYLIST_TRACKS = 5000

/** A name with whitespace collapsed and a sane length; falls back when nothing usable is left. */
export function cleanName(name: string, fallback = 'New playlist'): string {
  const collapsed = name.replace(/\s+/g, ' ').trim().slice(0, MAX_PLAYLIST_NAME)
  return collapsed || fallback
}

/** `name` if free, otherwise "name 2", "name 3"…, so two playlists never look identical. */
export function uniqueName(name: string, taken: readonly string[]): string {
  const used = new Set(taken.map((n) => n.toLowerCase()))
  if (!used.has(name.toLowerCase())) return name
  let n = 2
  while (used.has(`${name} ${n}`.toLowerCase())) n += 1
  return `${name} ${n}`
}

/** Tracks not already in the list, in order. */
export function addUnique(list: readonly Track[], extra: readonly Track[]): Track[] {
  const have = new Set(list.map((t) => t.id))
  const fresh = extra.filter((t) => !have.has(t.id) && have.add(t.id))
  return [...list, ...fresh].slice(0, MAX_PLAYLIST_TRACKS)
}

export function removeAt<T>(list: readonly T[], index: number): T[] {
  return index < 0 || index >= list.length ? [...list] : list.filter((_, i) => i !== index)
}

/** Moves one item; out-of-range positions are clamped so a drag past the end lands last. */
export function move<T>(list: readonly T[], from: number, to: number): T[] {
  if (from < 0 || from >= list.length) return [...list]
  const out = [...list]
  const [item] = out.splice(from, 1)
  out.splice(Math.max(0, Math.min(out.length, to)), 0, item)
  return out
}

export const totalSeconds = (tracks: readonly Track[]): number => tracks.reduce((sum, t) => sum + (t.duration || 0), 0)

/** "1 hr 12 min" / "42 min". */
export function formatTotal(seconds: number): string {
  const minutes = Math.round(seconds / 60)
  if (minutes < 60) return `${minutes} min`
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return m ? `${h} hr ${m} min` : `${h} hr`
}

/** "1 song", "3 songs". */
export const songCount = (n: number): string => `${n} ${n === 1 ? 'song' : 'songs'}`
