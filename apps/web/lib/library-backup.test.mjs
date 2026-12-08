import test from 'node:test'
import assert from 'node:assert/strict'
import { parseLibraryBackup, BackupError, MAX_HISTORY } from './library-backup.ts'

const song = (id, extra = {}) => ({
  id, title: `T${id}`, artist: 'A', album: 'B', duration: 120, image: '', downloadUrl: '', language: 'telugu', ...extra,
})

test('a complete backup round-trips', () => {
  const backup = parseLibraryBackup({
    playlists: { p1: { id: 'p1', name: 'Mix', songs: [song('1')], createdAt: 5 } },
    likedSongs: { 2: song('2') },
    history: [song('3')],
  })
  assert.equal(backup.playlists.p1.songs[0].id, '1')
  assert.ok(backup.likedSongs['2'])
  assert.equal(backup.history.length, 1)
})

test('missing sections default to empty rather than failing', () => {
  assert.deepEqual(parseLibraryBackup({}), { playlists: {}, history: [], likedSongs: {} })
})

test('records with only an id are rejected (they crash consumers that call title.split)', () => {
  assert.throws(() => parseLibraryBackup({ history: [{ id: '1' }] }), BackupError)
})

test('a null song inside a playlist rejects the whole backup', () => {
  assert.throws(
    () => parseLibraryBackup({ playlists: { p: { id: 'p', name: 'x', songs: [null] } } }),
    /not a song object/
  )
})

test('wrong container types are rejected', () => {
  assert.throws(() => parseLibraryBackup([]), BackupError)
  assert.throws(() => parseLibraryBackup(null), BackupError)
  assert.throws(() => parseLibraryBackup({ history: {} }), /"history" must be a list/)
  assert.throws(() => parseLibraryBackup({ playlists: [] }), /"playlists" must be an object/)
})

test('non-finite or negative durations are rejected', () => {
  assert.throws(() => parseLibraryBackup({ history: [song('1', { duration: Infinity })] }), /duration/)
  assert.throws(() => parseLibraryBackup({ history: [song('1', { duration: -3 })] }), /duration/)
  assert.throws(() => parseLibraryBackup({ history: [song('1', { duration: '90' })] }), /duration/)
})

test('non-string text fields are rejected', () => {
  assert.throws(() => parseLibraryBackup({ history: [song('1', { title: 42 })] }), /"title" must be text/)
})

test('the playlist record key is the playlist id, and a missing name is rejected', () => {
  const backup = parseLibraryBackup({ playlists: { real: { id: 'stale', name: 'N', songs: [] } } })
  assert.equal(backup.playlists.real.id, 'real')
  assert.throws(() => parseLibraryBackup({ playlists: { p: { songs: [] } } }), /missing "name"/)
})

test('liked songs are keyed by the song id, not the (untrusted) record key', () => {
  const backup = parseLibraryBackup({ likedSongs: { wrong: song('right') } })
  assert.deepEqual(Object.keys(backup.likedSongs), ['right'])
})

test('history is capped', () => {
  const history = Array.from({ length: MAX_HISTORY + 50 }, (_, i) => song(String(i)))
  assert.equal(parseLibraryBackup({ history }).history.length, MAX_HISTORY)
})
