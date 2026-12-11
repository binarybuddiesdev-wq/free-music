import { leadArtist, type Bucket, type TrackStat } from './listening-stats.ts'
import { songName } from './version-match.ts'
import type { Track } from './types'

const DAY_MS = 86_400_000

export const trackOf = (t: TrackStat): Track => ({ id: t.id, title: t.title, artists: t.artist, album: t.album, duration: 0, cover: t.cover })

/**
 * How much a song means to the listener right now: plays count most, minutes add to it, and everything fades with a
 * 30-day half-life so last week outweighs last year.
 */
export function affinity(t: TrackStat, now: number): number {
  let score = 0
  for (const [date, d] of Object.entries(t.days)) {
    const at = Date.parse(`${date}T12:00:00`)
    if (!Number.isFinite(at)) continue
    const ageDays = Math.max(0, (now - at) / DAY_MS)
    score += (d.plays * 3 + d.ms / 60_000) * 0.5 ** (ageDays / 30)
  }
  return score
}

export interface Taste { track: Track; score: number; lastHeard: number }

/** Every song with its score, best first. `liked` adds a flat bonus so hearts matter even before the plays do. */
export function tasteProfile(buckets: readonly Bucket[], liked: readonly Track[], now: number): Taste[] {
  const merged = new Map<string, Taste>()
  for (const b of buckets) {
    for (const t of Object.values(b.tracks)) {
      const hit = merged.get(t.id)
      const score = affinity(t, now)
      if (hit) { hit.score += score; hit.lastHeard = Math.max(hit.lastHeard, t.last) } else merged.set(t.id, { track: trackOf(t), score, lastHeard: t.last })
    }
  }
  for (const t of liked) {
    const hit = merged.get(t.id)
    if (hit) hit.score += 4
    else merged.set(t.id, { track: t, score: 4, lastHeard: 0 })
  }
  return [...merged.values()].filter((t) => t.score > 0.05).sort((a, b) => b.score - a.score)
}

/** Seeds for "because you listened to…": the best songs, at most one per artist so the shelves differ. */
export function pickSeeds(profile: readonly Taste[], count: number): Track[] {
  const seen = new Set<string>()
  const out: Track[] = []
  for (const { track } of profile) {
    const artist = leadArtist(track.artists).toLowerCase()
    if (seen.has(artist)) continue
    seen.add(artist)
    out.push(track)
    if (out.length >= count) break
  }
  return out
}

/** Favourites to hear again: strong taste, but not what was just on (played in the last `restHours`). */
export function listenAgain(profile: readonly Taste[], now: number, limit: number, restHours = 12): Track[] {
  const rested = profile.filter((t) => t.lastHeard === 0 || now - t.lastHeard > restHours * 3_600_000).map((t) => t.track)
  return blend([rested], new Set(), limit) // one entry per song, even if it was played as both song and video
}

/** Top artists by taste, with the song that best represents each. */
export function topArtistsByTaste(profile: readonly Taste[], limit: number): Array<{ name: string; cover: string }> {
  const scores = new Map<string, { name: string; cover: string; score: number }>()
  for (const { track, score } of profile) {
    const name = leadArtist(track.artists)
    const key = name.toLowerCase()
    const hit = scores.get(key)
    if (hit) hit.score += score
    else scores.set(key, { name, cover: track.cover, score })
  }
  return [...scores.values()].sort((a, b) => b.score - a.score).slice(0, limit).map(({ name, cover }) => ({ name, cover }))
}

/**
 * Several suggestion lists as one: taken in turns so no seed dominates, without repeats, without anything in
 * `exclude`, and without the same song under two ids (a song and its lyric video).
 */
export function blend(lists: readonly (readonly Track[])[], exclude: ReadonlySet<string>, limit: number): Track[] {
  const ids = new Set(exclude)
  const names = new Set<string>()
  const out: Track[] = []
  for (let i = 0; out.length < limit; i++) {
    let any = false
    for (const list of lists) {
      const t = list[i]
      if (!t) continue
      any = true
      const key = `${songName(t.title, t.artists)}|${leadArtist(t.artists).toLowerCase()}`
      if (ids.has(t.id) || names.has(key)) continue
      ids.add(t.id)
      names.add(key)
      out.push(t)
      if (out.length >= limit) break
    }
    if (!any) break
  }
  return out
}
