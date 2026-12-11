import test from 'node:test'
import assert from 'node:assert/strict'
import { addUnique, cleanName, formatTotal, move, removeAt, uniqueName } from './playlists.ts'
import { parseBackup, serializeBackup } from './library-backup.ts'
import { sanitizeTrack } from './track.ts'
import { DEFAULT_SETTINGS } from './settings.ts'

const t = (id, extra = {}) => ({ id: id.padEnd(11, 'x'), title: `Song ${id}`, artists: 'A', album: '', duration: 100, cover: 'https://i.ytimg.com/a.jpg', ...extra })

test('sanitizeTrack accepts a good track and bounds or rejects everything else', () => {
  assert.deepEqual(sanitizeTrack(t('abc')), t('abc'))
  assert.equal(sanitizeTrack({ ...t('abc'), id: 'short' }), null)
  assert.equal(sanitizeTrack({ ...t('abc'), title: '   ' }), null)
  assert.equal(sanitizeTrack(null), null)
  assert.equal(sanitizeTrack({ ...t('abc'), cover: 'javascript:alert(1)' }).cover, '')
  assert.equal(sanitizeTrack({ ...t('abc'), title: 'x'.repeat(999) }).title.length, 200)
  assert.equal(sanitizeTrack({ ...t('abc'), duration: -5 }).duration, 0)
  assert.equal(sanitizeTrack({ ...t('abc'), evil: 1 }).evil, undefined)
  assert.equal(sanitizeTrack({ ...t('abc'), video: true }).video, true)
})

test('playlist helpers', () => {
  assert.equal(cleanName('  My   mix  '), 'My mix')
  assert.equal(cleanName('   '), 'New playlist')
  assert.equal(uniqueName('Mix', ['mix', 'Mix 2']), 'Mix 3')
  assert.equal(uniqueName('Fresh', ['Mix']), 'Fresh')
  const a = t('a'), b = t('b')
  assert.deepEqual(addUnique([a], [a, b, b]).map((x) => x.title), ['Song a', 'Song b'])
  assert.deepEqual(move([1, 2, 3, 4], 0, 2), [2, 3, 1, 4])
  assert.deepEqual(move([1, 2, 3], 0, 99), [2, 3, 1])
  assert.deepEqual(move([1, 2, 3], 9, 0), [1, 2, 3])
  assert.deepEqual(removeAt([1, 2, 3], 1), [1, 3])
  assert.deepEqual(removeAt([1, 2, 3], 7), [1, 2, 3])
  assert.equal(formatTotal(42 * 60), '42 min')
  assert.equal(formatTotal(72 * 60), '1 hr 12 min')
  assert.equal(formatTotal(120 * 60), '2 hr')
})

const data = () => ({ liked: [t('a')], recent: [t('b')], playlists: [{ id: 'p1', name: 'Road', tracks: [t('a'), t('b')], createdAt: 1, updatedAt: 2 }], settings: DEFAULT_SETTINGS, stats: [] })

test('a backup round-trips', () => {
  const parsed = parseBackup(serializeBackup(data(), 5))
  assert.equal(parsed.ok, true)
  assert.deepEqual(parsed.data, data())
})

import { emptyBucket, record } from './listening-stats.ts'
test('listening history survives a backup and bad history is rejected or cleaned', () => {
  const b = emptyBucket('2026-03')
  record(b, t('a'), 5000, true, new Date('2026-03-05T10:00:00'))
  const parsed = parseBackup(serializeBackup({ ...data(), stats: [b] }, 1))
  assert.equal(parsed.ok, true)
  assert.deepEqual(parsed.data.stats, [b])
  assert.equal(parseBackup(JSON.stringify({ app: 'pulse', version: 1, stats: 'x' })).ok, false)
  const messy = parseBackup(JSON.stringify({ app: 'pulse', version: 1, stats: [b, b, { month: 'nope' }] }))
  assert.equal(messy.data.stats.length, 1)
})

test('bad backups are rejected with a reason and never partially accepted', () => {
  assert.equal(parseBackup('not json').ok, false)
  assert.equal(parseBackup('{"app":"other"}').ok, false)
  assert.equal(parseBackup('{"app":"pulse","version":99}').ok, false)
  assert.equal(parseBackup('[]').ok, false)
  assert.equal(parseBackup(JSON.stringify({ app: 'pulse', version: 1, liked: 'x' })).ok, false)
})

test('hostile backup content is cleaned: bad tracks dropped, duplicates merged, settings sanitised', () => {
  const file = JSON.stringify({ app: 'pulse', version: 1, liked: [t('a'), t('a'), { id: 'bad' }, 5], playlists: [{ name: 7, tracks: [t('c')] }, { id: 'p', name: 'Ok', tracks: [] }, { id: 'p', name: 'Dup id', tracks: [] }], settings: { crossfadeSeconds: 9999, speed: 'fast' } })
  const parsed = parseBackup(file)
  assert.equal(parsed.ok, true)
  assert.equal(parsed.data.liked.length, 1)
  assert.equal(parsed.data.playlists.length, 3)
  assert.equal(new Set(parsed.data.playlists.map((p) => p.id)).size, 3)
  assert.equal(parsed.data.playlists[0].name, 'New playlist')
  assert.equal(parsed.data.settings.crossfadeSeconds, 12)
  assert.equal(parsed.data.settings.speed, 1)
})

import { indexAfterMove, pushSearch, sortTracks } from './playlists.ts'

test('the playing index follows the song when the queue is reordered', () => {
  const run = (list, current, from, to) => {
    const id = list[current]
    const next = move(list, from, to)
    assert.equal(next[indexAfterMove(current, from, to, list.length)], id)
  }
  for (let current = 0; current < 5; current++) for (let from = 0; from < 5; from++) for (const to of [0, 1, 2, 3, 4, 99]) run(['a', 'b', 'c', 'd', 'e'], current, from, to)
})

test('sorting and search history', () => {
  const l = [{ title: 'b', artists: 'Z', duration: 3 }, { title: 'A', artists: 'Y', duration: 1 }, { title: 'á', artists: 'Y', duration: 2 }]
  assert.deepEqual(sortTracks(l, 'title').map((t) => t.title), ['A', 'á', 'b'])
  assert.deepEqual(sortTracks(l, 'duration').map((t) => t.duration), [1, 2, 3])
  assert.deepEqual(sortTracks(l, 'added'), l)
  assert.deepEqual(pushSearch(['a', 'B'], 'b'), ['b', 'a'])
  assert.deepEqual(pushSearch(['a'], '   '), ['a'])
  assert.equal(pushSearch(Array.from({ length: 20 }, (_, i) => `q${i}`), 'new').length, 12)
})

import { clampOffset, formatOffset, lineDistance } from './lyrics-offset.ts'
test('lyrics offset helpers', () => {
  assert.equal(clampOffset(0.3), 0.25)
  assert.equal(clampOffset(99), 10)
  assert.equal(clampOffset(-99), -10)
  assert.equal(clampOffset(NaN), 0)
  assert.equal(Object.is(clampOffset(-0.01), 0), true)
  assert.equal(formatOffset(0), 'In sync')
  assert.equal(formatOffset(-1.25), '−1.25s')
  assert.equal(lineDistance(9, 2), 4)
  assert.equal(lineDistance(3, -1), 0)
})

import { chunkRanges, formatBytes, totalFromContentRange } from './download-math.ts'
test('download helpers', () => {
  assert.equal(totalFromContentRange('bytes 0-1048575/3456789'), 3456789)
  assert.equal(totalFromContentRange('bytes */*'), null)
  assert.equal(totalFromContentRange(null), null)
  assert.deepEqual(chunkRanges(2500, 1000), [[0, 999], [1000, 1999], [2000, 2499]])
  assert.deepEqual(chunkRanges(1000, 1000), [[0, 999]])
  assert.deepEqual(chunkRanges(0, 1000), [])
  assert.equal(formatBytes(3.4 * 1024 ** 2), '3.4 MB')
  assert.equal(formatBytes(2048), '2 KB')
})
