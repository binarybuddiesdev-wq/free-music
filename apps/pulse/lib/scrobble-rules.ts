import { artistsOverlap } from './lyrics-match.ts'
import { md5 } from './md5.ts'
import { songName } from './version-match.ts'

/** Last.fm's rules: songs under 30 s never count; otherwise after half the song or four minutes, whichever is first. */
export const MIN_TRACK_SECONDS = 30
export const MAX_THRESHOLD_SECONDS = 240

export function scrobbleThreshold(durationSeconds: number): number | null {
  if (!Number.isFinite(durationSeconds) || durationSeconds < MIN_TRACK_SECONDS) return null
  return Math.min(durationSeconds / 2, MAX_THRESHOLD_SECONDS)
}

export interface PlayTimer { last: number | null; played: number }
export const newPlayTimer = (): PlayTimer => ({ last: null, played: 0 })

/**
 * Adds the time that really passed while playing. A jump bigger than a tick (a seek) counts as nothing, and so does
 * going backwards, so skipping around cannot earn a scrobble. Speed up to 2x moves position at most 2 s per second.
 */
export function advancePlayTimer(timer: PlayTimer, position: number, playing: boolean, maxStep = 3): PlayTimer {
  const delta = timer.last === null ? 0 : position - timer.last
  const counts = playing && delta > 0 && delta <= maxStep
  return { last: position, played: timer.played + (counts ? delta : 0) }
}

/** Parameters sorted by name, joined as name+value, plus the secret, hashed: Last.fm's request signature. */
export function lastfmSignature(params: Record<string, string>, secret: string): string {
  const base = Object.keys(params)
    .filter((k) => k !== 'format' && k !== 'callback')
    .sort()
    .map((k) => k + params[k])
    .join('')
  return md5(base + secret)
}

/** Last.fm wants one artist; "A, B & C" becomes "A". */
export const primaryArtist = (artists: string): string => artists.split(/\s*(?:,|&| feat\.? | ft\.? )\s*/i)[0]?.trim() || artists

/** The same song in its other version (song ↔ video): listening carries over instead of starting a new listen. */
export const sameSong = (a: { title: string; artist: string }, b: { title: string; artist: string }): boolean =>
  songName(a.title, a.artist) === songName(b.title, b.artist) && artistsOverlap(a.artist, b.artist)
