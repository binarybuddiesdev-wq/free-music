import { monthTops, peakHour, personalityOf, type Bucket, type Personality, type Ranked, type Summary } from './listening-stats.ts'

export type Slide =
  | { kind: 'opener'; year: number }
  | { kind: 'minutes'; minutes: number; plays: number; days: number }
  | { kind: 'busiest-day'; date: string; ms: number; song: Ranked | null }
  | { kind: 'clock'; personality: Personality; peak: number }
  | { kind: 'artist'; artist: Ranked }
  | { kind: 'top-artists'; artists: Ranked[] }
  | { kind: 'song'; song: Ranked }
  | { kind: 'top-songs'; songs: Ranked[] }
  | { kind: 'albums'; albums: Ranked[] }
  | { kind: 'months'; months: Array<{ month: string; title: string; artist: string; cover: string }> }
  | { kind: 'discovery'; songs: number; artists: number }
  | { kind: 'summary'; summary: Summary; year: number }

/** The slides of a year in review. Slides that would be empty or thin are left out. */
export function buildSlides(summary: Summary, buckets: readonly Bucket[], year: number): Slide[] {
  if (summary.songs.length === 0) return []
  const slides: Slide[] = [{ kind: 'opener', year }, { kind: 'minutes', minutes: Math.round(summary.totalMs / 60_000), plays: summary.totalPlays, days: Object.keys(summary.dayMs).length }]
  if (summary.busiestDay && summary.busiestDay.ms > 0) {
    const date = summary.busiestDay.date
    const song = bestOnDay(buckets, date)
    slides.push({ kind: 'busiest-day', date, ms: summary.busiestDay.ms, song })
  }
  const personality = personalityOf(summary.hours)
  const peak = peakHour(summary.hours)
  if (personality && peak !== null) slides.push({ kind: 'clock', personality, peak })
  if (summary.artists[0]) slides.push({ kind: 'artist', artist: summary.artists[0] })
  if (summary.artists.length >= 3) slides.push({ kind: 'top-artists', artists: summary.artists.slice(0, 5) })
  slides.push({ kind: 'song', song: summary.songs[0] })
  if (summary.songs.length >= 3) slides.push({ kind: 'top-songs', songs: summary.songs.slice(0, 5) })
  if (summary.albums.length >= 3) slides.push({ kind: 'albums', albums: summary.albums.slice(0, 5) })
  const months = monthTops(buckets, year)
  if (months.length >= 2) slides.push({ kind: 'months', months: months.map((m) => ({ month: m.month, title: m.song.title, artist: m.song.artist, cover: m.song.cover })) })
  slides.push({ kind: 'discovery', songs: summary.distinctSongs, artists: summary.distinctArtists })
  slides.push({ kind: 'summary', summary, year })
  return slides
}

function bestOnDay(buckets: readonly Bucket[], date: string): Ranked | null {
  let best: Ranked | null = null
  for (const b of buckets) {
    if (!date.startsWith(b.month)) continue
    for (const t of Object.values(b.tracks)) {
      const d = t.days[date]
      if (d && (!best || d.ms > best.ms)) best = { key: t.id, title: t.title, subtitle: t.artist, cover: t.cover, ms: d.ms, plays: d.plays, track: t }
    }
  }
  return best
}

export const PERSONALITY_COPY: Record<Personality, { title: string; line: string }> = {
  'night-owl': { title: 'Night owl', line: 'Your best listening happens after dark.' },
  'early-bird': { title: 'Early bird', line: 'Mornings are your soundtrack hour.' },
  'golden-hour': { title: 'Golden hour', line: 'Evenings are when the music comes on.' },
  daytime: { title: 'Daytime listener', line: 'You keep the music going through the day.' },
  'all-day': { title: 'All-day listener', line: 'No hour of the day is without music.' },
}

/** "6 AM", "12 PM", "11 PM". */
export const hourLabel = (h: number): string => `${h % 12 === 0 ? 12 : h % 12} ${h < 12 ? 'AM' : 'PM'}`

/** "Mar 30" from `2026-03-30`. */
export function shortDate(date: string): string {
  const d = new Date(`${date}T12:00:00`)
  return Number.isNaN(d.getTime()) ? date : d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}

export const monthName = (month: string): string => new Date(`${month}-01T12:00:00`).toLocaleDateString(undefined, { month: 'long' })
