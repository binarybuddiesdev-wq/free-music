/**
 * Pairing a song with its music video (and back). YouTube Music lists them as separate videos, so the pair has to be
 * recognised by title, artist and length. Pure functions, unit-tested.
 */
import { artistSet, artistsOverlap, coreTitle, normalize } from './lyrics-match.ts'

export interface VersionTarget {
  title: string
  artist: string
  /** Seconds; 0 when unknown. */
  duration: number
}

/** Video titles often read "Artist - Song (Official Video)" or "Song | Artist": the song is the part that is not the artist. */
export function songName(title: string, artist: string): string {
  const parts = title.replace(/[([][^)\]]*[)\]]/g, ' ').split(/\s[-–—|]\s/).map((p) => p.trim()).filter(Boolean)
  if (parts.length > 1) {
    const artists = artistSet(artist)
    const rest = parts.filter((p) => !artists.has(normalize(p)))
    if (rest.length && rest.length < parts.length) return normalize(rest[0])
  }
  return coreTitle(title)
}

/** How far apart the lengths of the two versions may be: music videos add intros and outros. */
export const versionTolerance = (seconds: number): number => Math.max(25, seconds * 0.15)

/** Fan uploads that share a song's title but are not its music video. */
const UNOFFICIAL = /\b(lyrics?|karaoke|cover|reaction|slowed|reverb|sped up|8d|nightcore|remix|instrumental|status|tutorial|live|audio|mashup)\b/i

/** A candidate is only an alternative to the track if it is not an unofficial upload the track itself is not. */
const officialEnough = (wantedTitle: string, hitTitle: string): boolean => !UNOFFICIAL.test(hitTitle) || UNOFFICIAL.test(wantedTitle)

/** The hit that is the other version of `wanted`, or null. The closest length wins. */
export function pickCounterpart<T extends VersionTarget>(wanted: VersionTarget, hits: T[]): T | null {
  const name = songName(wanted.title, wanted.artist)
  const tolerance = versionTolerance(wanted.duration)
  const delta = (h: T) => (wanted.duration > 0 && h.duration > 0 ? Math.abs(h.duration - wanted.duration) : tolerance)
  return hits
    .filter((h) => songName(h.title, h.artist || wanted.artist) === name && artistsOverlap(wanted.artist, h.artist) && officialEnough(wanted.title, h.title) && delta(h) <= tolerance)
    .sort((a, b) => delta(a) - delta(b))[0] ?? null
}
