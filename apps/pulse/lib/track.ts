import type { Track } from './types'

const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/
const clip = (value: string, max: number): string => value.slice(0, max)

/**
 * A track rebuilt from untrusted data (a backup file, old storage): every field checked and bounded, nothing else
 * kept. Returns null if it cannot be a playable track.
 */
export function sanitizeTrack(value: unknown): Track | null {
  if (!value || typeof value !== 'object') return null
  const t = value as Record<string, unknown>
  if (typeof t.id !== 'string' || !VIDEO_ID.test(t.id) || typeof t.title !== 'string' || !t.title.trim()) return null
  const duration = typeof t.duration === 'number' && Number.isFinite(t.duration) && t.duration >= 0 ? Math.round(t.duration) : 0
  const cover = typeof t.cover === 'string' && /^https:\/\//.test(t.cover) ? clip(t.cover, 600) : ''
  return {
    id: t.id,
    title: clip(t.title.trim(), 200),
    artists: typeof t.artists === 'string' ? clip(t.artists, 200) : '',
    album: typeof t.album === 'string' ? clip(t.album, 200) : '',
    duration,
    cover,
    ...(t.video === true ? { video: true } : {}),
  }
}
