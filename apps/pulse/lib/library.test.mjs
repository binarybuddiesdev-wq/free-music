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

const data = () => ({ liked: [t('a')], recent: [t('b')], playlists: [{ id: 'p1', name: 'Road', tracks: [t('a'), t('b')], createdAt: 1, updatedAt: 2 }], settings: DEFAULT_SETTINGS })

test('a backup round-trips', () => {
  const parsed = parseBackup(serializeBackup(data(), 5))
  assert.equal(parsed.ok, true)
  assert.deepEqual(parsed.data, data())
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
