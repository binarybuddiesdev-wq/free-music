import test from 'node:test'
import assert from 'node:assert/strict'
import { emptyBucket, formatListening, leadArtist, monthTops, periodRange, personalityOf, playThresholdMs, record, sanitizeBucket, summarize } from './listening-stats.ts'
import { affinity, blend, listenAgain, pickSeeds, tasteProfile } from './recommend.ts'

const trk = (n, artists = `Artist ${n}`, extra = {}) => ({ id: String(n).padStart(11, 'x'), title: `Song ${n}`, artists, album: '', duration: 200, cover: 'https://i.ytimg.com/a.jpg', ...extra })
const at = (iso) => new Date(iso)

test('play threshold: half the song, between 30 s and 4 min', () => {
  assert.equal(playThresholdMs(20), 30_000)
  assert.equal(playThresholdMs(200), 100_000)
  assert.equal(playThresholdMs(900), 240_000)
  assert.equal(playThresholdMs(0), 30_000)
  assert.equal(playThresholdMs(NaN), 30_000)
})

test('recording adds minutes, plays, days and hours', () => {
  const b = emptyBucket('2026-03')
  record(b, trk(1), 8000, false, at('2026-03-05T22:10:00'))
  record(b, trk(1), 8000, true, at('2026-03-05T22:10:08'))
  record(b, trk(1), 5000, false, at('2026-03-06T09:00:00'))
  const t = b.tracks[trk(1).id]
  assert.equal(t.ms, 21000); assert.equal(t.plays, 1)
  assert.deepEqual(t.days['2026-03-05'], { ms: 16000, plays: 1 })
  assert.equal(b.hours[22], 16000); assert.equal(b.hours[9], 5000)
  assert.equal(record(b, trk(9), 0, false, at('2026-03-06T09:00:00')), b)
  assert.equal(b.tracks[trk(9).id], undefined)
})

const fixture = () => {
  const mar = emptyBucket('2026-03'), apr = emptyBucket('2026-04')
  record(mar, trk(1, 'A, B', { album: 'Alb' }), 600_000, true, at('2026-03-30T23:00:00'))
  record(apr, trk(1, 'A, B', { album: 'Alb' }), 300_000, true, at('2026-04-02T08:00:00'))
  record(apr, trk(2, 'A'), 120_000, true, at('2026-04-03T08:00:00'))
  record(apr, trk(3, 'C'), 60_000, true, at('2026-04-03T09:00:00'))
  return [mar, apr]
}

test('summaries rank songs, artists and albums, and respect the date range', () => {
  const all = summarize(fixture(), null, null)
  assert.equal(all.totalMs, 1_080_000); assert.equal(all.totalPlays, 4)
  assert.equal(all.songs[0].title, 'Song 1')
  assert.equal(all.artists[0].title, 'A')
  assert.equal(all.artists[0].plays, 3)
  assert.equal(all.albums.length, 1)
  assert.equal(all.busiestDay.date, '2026-03-30')
  const april = summarize(fixture(), '2026-04-01', '2026-04-30')
  assert.equal(april.totalMs, 480_000)
  assert.equal(april.distinctSongs, 3)
  assert.equal(summarize(fixture(), '2026-04-03', '2026-04-03').totalMs, 180_000)
  assert.equal(summarize([], null, null).songs.length, 0)
})

test('period ranges', () => {
  const d = at('2026-04-09T12:00:00') // Thursday
  assert.deepEqual(periodRange('week', d), { from: '2026-04-06', to: '2026-04-09' })
  assert.deepEqual(periodRange('month', d), { from: '2026-04-01', to: '2026-04-09' })
  assert.deepEqual(periodRange('year', d), { from: '2026-01-01', to: '2026-04-09' })
  assert.deepEqual(periodRange('all', d), { from: null, to: null })
  assert.equal(periodRange('week', at('2026-04-12T12:00:00')).from, '2026-04-06') // Sunday belongs to the week before
})

test('personality, month tops, formatting, lead artist', () => {
  const h = (i, v) => Array.from({ length: 24 }, (_, k) => (k === i ? v : 0))
  assert.equal(personalityOf(h(23, 5)), 'night-owl')
  assert.equal(personalityOf(h(7, 5)), 'early-bird')
  assert.equal(personalityOf(h(19, 5)), 'golden-hour')
  assert.equal(personalityOf(h(13, 5)), 'daytime')
  assert.equal(personalityOf(Array(24).fill(0)), null)
  assert.deepEqual(monthTops(fixture(), 2026).map((m) => m.month), ['2026-03', '2026-04'])
  assert.equal(formatListening(0), '0 min'); assert.equal(formatListening(1000), '<1 min'); assert.equal(formatListening(72 * 60_000), '1 hr 12 min')
  assert.equal(leadArtist('Arijit Singh, Shreya Ghoshal'), 'Arijit Singh'); assert.equal(leadArtist('A feat. B'), 'A')
})

test('stored buckets are validated', () => {
  const good = JSON.parse(JSON.stringify(fixture()[1]))
  assert.equal(sanitizeBucket(good).tracks[trk(1).id].plays, 1)
  assert.equal(sanitizeBucket({ month: '2026-13' }), null)
  assert.equal(sanitizeBucket(null), null)
  const bad = { month: '2026-04', hours: ['x'], tracks: { a: { id: 'short', title: 'x' }, b: { id: trk(5).id, title: 'ok', cover: 'javascript:1', days: { '2026-04-01': { ms: -5, plays: 'many' }, '2025-01-01': { ms: 9, plays: 1 } } } } }
  const clean = sanitizeBucket(bad)
  assert.equal(Object.keys(clean.tracks).length, 1)
  assert.equal(clean.tracks[trk(5).id].cover, ''); assert.equal(clean.tracks[trk(5).id].ms, 0)
  assert.equal(Object.keys(clean.tracks[trk(5).id].days).length, 1)
  assert.equal(clean.hours[0], 0)
})

test('recent listening outweighs old; likes count', () => {
  const now = Date.parse('2026-04-10T12:00:00')
  const recent = fixture()[1].tracks[trk(2).id]
  const old = { ...recent, days: { '2025-04-03': { ms: 120_000, plays: 1 } } }
  assert.ok(affinity(recent, now) > affinity(old, now) * 10)
  const profile = tasteProfile(fixture(), [trk(7, 'Z')], now)
  assert.ok(profile.some((p) => p.track.id === trk(7).id))
  assert.ok(profile[0].score >= profile[profile.length - 1].score)
})

test('seeds are one per artist, listen-again rests what just played', () => {
  const now = Date.parse('2026-04-04T12:00:00')
  const profile = tasteProfile(fixture(), [], now)
  const seeds = pickSeeds(profile, 5)
  assert.equal(new Set(seeds.map((s) => s.artists.split(',')[0])).size, seeds.length)
  const fresh = Date.parse('2026-04-03T09:30:00')
  assert.ok(!listenAgain(tasteProfile(fixture(), [], fresh), fresh, 10).some((t) => t.id === trk(3).id))
})

test('listen again shows a song once even if heard as song and video', () => {
  const b = emptyBucket('2026-04')
  record(b, trk(1), 200_000, true, at('2026-04-01T10:00:00'))
  record(b, { ...trk(1), id: 'twin0000001', title: 'Song 1 (Official Video)' }, 100_000, true, at('2026-04-01T11:00:00'))
  const now = Date.parse('2026-04-05T12:00:00')
  assert.equal(listenAgain(tasteProfile([b], [], now), now, 10).length, 1)
})

test('blend interleaves, dedupes and excludes', () => {
  const a = [trk(1), trk(2), trk(3)], b = [trk(4), trk(2), trk(5)]
  const out = blend([a, b], new Set([trk(3).id]), 10).map((t) => t.title)
  assert.deepEqual(out, ['Song 1', 'Song 4', 'Song 2', 'Song 5'])
  assert.equal(blend([a, b], new Set(), 2).length, 2)
  assert.deepEqual(blend([], new Set(), 5), [])
  // the same song as a lyric video is not offered twice
  const twin = [{ ...trk(1), id: 'twin0000001', title: 'Song 1 (Official Video)', artists: 'Artist 1' }]
  assert.equal(blend([[trk(1)], twin], new Set(), 5).length, 1)
})

import { buildSlides, hourLabel } from './replay-year.ts'
test('year slides leave out what would be empty', () => {
  const b = fixture()
  assert.deepEqual(buildSlides(summarize([], null, null), [], 2026), [])
  const kinds = buildSlides(summarize(b, '2026-01-01', '2026-12-31'), b, 2026).map((s) => s.kind)
  assert.deepEqual(kinds, ['opener', 'minutes', 'busiest-day', 'clock', 'artist', 'song', 'top-songs', 'months', 'discovery', 'summary'])
  const one = emptyBucket('2026-04'); record(one, trk(1), 60_000, true, at('2026-04-01T10:00:00'))
  const small = buildSlides(summarize([one], null, null), [one], 2026).map((s) => s.kind)
  assert.ok(!small.includes('top-songs') && !small.includes('months') && small.includes('summary'))
  assert.equal(hourLabel(0), '12 AM'); assert.equal(hourLabel(13), '1 PM')
})
