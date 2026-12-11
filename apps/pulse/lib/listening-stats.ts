import type { Track } from './types'

/**
 * What the listener has played, kept as one bucket per calendar month so old months never have to be rewritten.
 * Minutes accumulate while audio is really playing; a "play" is counted once a song has been listened to for half
 * its length (at most four minutes, at least thirty seconds), the same rule scrobbling uses.
 */
export interface DayStat { ms: number; plays: number }

export interface TrackStat {
  id: string
  title: string
  artist: string
  album: string
  cover: string
  ms: number
  plays: number
  /** Last time it was heard, epoch ms. */
  last: number
  /** Per day, `YYYY-MM-DD`. */
  days: Record<string, DayStat>
}

export interface Bucket {
  /** `YYYY-MM`. */
  month: string
  tracks: Record<string, TrackStat>
  /** Milliseconds listened per hour of the day (local time). */
  hours: number[]
}

export const PLAY_FLOOR_MS = 30_000
export const PLAY_CEILING_MS = 240_000
/** The most one tick may add: a pause or a sleeping tab must not turn into listening time. */
export const MAX_STEP_MS = 8_000

export const emptyBucket = (month: string): Bucket => ({ month, tracks: {}, hours: Array.from({ length: 24 }, () => 0) })

const pad = (n: number): string => String(n).padStart(2, '0')
export const monthKey = (d: Date): string => `${d.getFullYear()}-${pad(d.getMonth() + 1)}`
export const dayKey = (d: Date): string => `${monthKey(d)}-${pad(d.getDate())}`

/** Listening needed before a song counts as played. */
export function playThresholdMs(durationSeconds: number): number {
  if (!Number.isFinite(durationSeconds) || durationSeconds <= 0) return PLAY_FLOOR_MS
  return Math.max(PLAY_FLOOR_MS, Math.min((durationSeconds * 1000) / 2, PLAY_CEILING_MS))
}

/** Adds `ms` of listening (and a play, if `countsAsPlay`) to the bucket. Mutates and returns it. */
export function record(bucket: Bucket, track: Pick<Track, 'id' | 'title' | 'artists' | 'album' | 'cover'>, ms: number, countsAsPlay: boolean, at: Date): Bucket {
  if (ms <= 0 && !countsAsPlay) return bucket
  const entry = (bucket.tracks[track.id] ??= { id: track.id, title: track.title, artist: track.artists, album: track.album, cover: track.cover, ms: 0, plays: 0, last: 0, days: {} })
  const day = (entry.days[dayKey(at)] ??= { ms: 0, plays: 0 })
  entry.ms += ms
  day.ms += ms
  if (countsAsPlay) { entry.plays += 1; day.plays += 1 }
  entry.last = Math.max(entry.last, at.getTime())
  bucket.hours[at.getHours()] += ms
  return bucket
}

/** "A, B & C" and "A feat. B" count for A. */
export function leadArtist(credit: string): string {
  return credit.split(/\s*(?:,|&|;| feat\.? | ft\.? | x )\s*/i)[0]?.trim() || credit.trim()
}

export interface Ranked { key: string; title: string; subtitle: string; cover: string; ms: number; plays: number; track?: TrackStat }

export interface Summary {
  totalMs: number
  totalPlays: number
  songs: Ranked[]
  artists: Ranked[]
  albums: Ranked[]
  hours: number[]
  busiestDay: { date: string; ms: number } | null
  distinctSongs: number
  distinctArtists: number
  distinctAlbums: number
  /** Listening per day (`YYYY-MM-DD`) inside the range. */
  dayMs: Record<string, number>
}

const byListening = (a: Ranked, b: Ranked): number => b.ms - a.ms || b.plays - a.plays || a.title.localeCompare(b.title)

/**
 * Ranks everything in `buckets` between `from` and `to` (inclusive day keys; null for all time). Only days inside the
 * range count, so a week is a week even though months are stored whole. Hour-of-day is only kept per month, so it is
 * pro-rated for partial months.
 */
export function summarize(buckets: readonly Bucket[], from: string | null, to: string | null): Summary {
  const songs = new Map<string, Ranked>()
  const artists = new Map<string, Ranked>()
  const albums = new Map<string, Ranked>()
  const dayMs: Record<string, number> = {}
  const hours = Array.from({ length: 24 }, () => 0)
  let totalMs = 0
  let totalPlays = 0

  for (const bucket of buckets) {
    let bucketMs = 0
    let inRangeMs = 0
    for (const t of Object.values(bucket.tracks)) {
      let ms = 0
      let plays = 0
      for (const [date, d] of Object.entries(t.days)) {
        bucketMs += d.ms
        if ((from && date < from) || (to && date > to)) continue
        ms += d.ms
        plays += d.plays
        dayMs[date] = (dayMs[date] ?? 0) + d.ms
      }
      inRangeMs += ms
      if (ms <= 0 && plays <= 0) continue
      totalMs += ms
      totalPlays += plays
      add(songs, t.id, { title: t.title, subtitle: t.artist, cover: t.cover, track: t }, ms, plays)
      const artist = leadArtist(t.artist)
      if (artist) add(artists, artist.toLowerCase(), { title: artist, subtitle: '', cover: t.cover }, ms, plays)
      if (t.album) add(albums, `${t.album.toLowerCase()}|${artist.toLowerCase()}`, { title: t.album, subtitle: artist, cover: t.cover }, ms, plays)
    }
    const share = bucketMs > 0 ? inRangeMs / bucketMs : 0
    bucket.hours.forEach((h, i) => { hours[i] += h * share })
  }

  const rank = (m: Map<string, Ranked>): Ranked[] => [...m.values()].sort(byListening)
  const busiest = Object.entries(dayMs).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]
  return {
    totalMs, totalPlays,
    songs: rank(songs), artists: rank(artists), albums: rank(albums),
    hours,
    busiestDay: busiest && busiest[1] > 0 ? { date: busiest[0], ms: busiest[1] } : null,
    distinctSongs: songs.size, distinctArtists: artists.size, distinctAlbums: albums.size,
    dayMs,
  }
}

function add(map: Map<string, Ranked>, key: string, base: Pick<Ranked, 'title' | 'subtitle' | 'cover' | 'track'>, ms: number, plays: number): void {
  const hit = map.get(key)
  if (hit) {
    hit.ms += ms
    hit.plays += plays
    // keep artwork from the song heard most
    if (!hit.cover && base.cover) hit.cover = base.cover
  } else map.set(key, { key, ...base, ms, plays })
}

export type Period = 'week' | 'month' | 'year' | 'all'

/** Day-key range of a period ending today (the week starts on Monday). */
export function periodRange(period: Period, today: Date): { from: string | null; to: string | null } {
  const to = dayKey(today)
  if (period === 'all') return { from: null, to: null }
  if (period === 'year') return { from: `${today.getFullYear()}-01-01`, to }
  if (period === 'month') return { from: `${monthKey(today)}-01`, to }
  const monday = new Date(today)
  monday.setDate(today.getDate() - ((today.getDay() + 6) % 7))
  return { from: dayKey(monday), to }
}

export type Personality = 'night-owl' | 'early-bird' | 'golden-hour' | 'daytime' | 'all-day'

/** The kind of listener the hours of the day describe, or null with no listening. */
export function personalityOf(hours: readonly number[]): Personality | null {
  const total = hours.reduce((a, b) => a + b, 0)
  if (total <= 0) return null
  const share = (from: number, to: number): number => hours.slice(from, to + 1).reduce((a, b) => a + b, 0) / total
  if (share(22, 23) + share(0, 3) >= 0.3) return 'night-owl'
  if (share(5, 9) >= 0.3) return 'early-bird'
  if (share(17, 21) >= 0.4) return 'golden-hour'
  if (share(10, 16) >= 0.5) return 'daytime'
  return 'all-day'
}

export const peakHour = (hours: readonly number[]): number | null => {
  let best = -1
  hours.forEach((h, i) => { if (h > 0 && (best < 0 || h > hours[best])) best = i })
  return best < 0 ? null : best
}

/** The best song for each month of a year (most listening that month), months with listening only. */
export function monthTops(buckets: readonly Bucket[], year: number): Array<{ month: string; song: TrackStat }> {
  const out: Array<{ month: string; song: TrackStat }> = []
  for (const b of buckets.filter((x) => x.month.startsWith(`${year}-`)).sort((a, c) => a.month.localeCompare(c.month))) {
    const top = Object.values(b.tracks).sort((x, y) => y.ms - x.ms)[0]
    if (top && top.ms > 0) out.push({ month: b.month, song: top })
  }
  return out
}

/** Hours and minutes for display: "3 hr 12 min", "42 min", "<1 min". */
export function formatListening(ms: number): string {
  const minutes = Math.round(ms / 60_000)
  if (minutes < 1) return ms > 0 ? '<1 min' : '0 min'
  if (minutes < 60) return `${minutes} min`
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return m ? `${h} hr ${m} min` : `${h} hr`
}

/** Checks one stored bucket (from storage or a backup) and rebuilds it clean; null if unusable. */
export function sanitizeBucket(raw: unknown): Bucket | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  if (typeof r.month !== 'string' || !/^\d{4}-(0[1-9]|1[0-2])$/.test(r.month)) return null
  const num = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : 0)
  const text = (v: unknown, max: number): string => (typeof v === 'string' ? v.slice(0, max) : '')
  const bucket = emptyBucket(r.month)
  if (Array.isArray(r.hours)) bucket.hours = bucket.hours.map((_, i) => num((r.hours as unknown[])[i]))
  if (r.tracks && typeof r.tracks === 'object') {
    for (const t of Object.values(r.tracks as Record<string, unknown>)) {
      if (!t || typeof t !== 'object') continue
      const e = t as Record<string, unknown>
      const id = text(e.id, 11)
      if (!/^[A-Za-z0-9_-]{11}$/.test(id) || !text(e.title, 200)) continue
      const days: Record<string, DayStat> = {}
      if (e.days && typeof e.days === 'object') {
        for (const [date, d] of Object.entries(e.days as Record<string, unknown>)) {
          if (!date.startsWith(`${r.month}-`) || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !d || typeof d !== 'object') continue
          days[date] = { ms: num((d as Record<string, unknown>).ms), plays: Math.round(num((d as Record<string, unknown>).plays)) }
        }
      }
      const ms = Object.values(days).reduce((a, d) => a + d.ms, 0)
      const plays = Object.values(days).reduce((a, d) => a + d.plays, 0)
      const cover = text(e.cover, 600)
      bucket.tracks[id] = { id, title: text(e.title, 200), artist: text(e.artist, 200), album: text(e.album, 200), cover: /^https:\/\//.test(cover) ? cover : '', ms, plays, last: num(e.last), days }
    }
  }
  return bucket
}
