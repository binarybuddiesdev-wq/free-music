import test from 'node:test'
import assert from 'node:assert/strict'
import { mergeSearchPages, pageItems } from './search-pages.ts'

const song = (id, title, album, extra = {}) => ({
  id, title, artist: 'Artist', album, duration: 200, image: '', downloadUrl: '', language: 'telugu', ...extra,
})

test('later pages replace an earlier compilation copy with the original release', () => {
  const compilation = song('c1', 'Track (From "Film")', 'Hits 2020')
  const original = song('o1', 'Track', 'Film')
  const merged = mergeSearchPages([{ songs: [compilation] }, { songs: [original] }], 'songs')
  assert.deepEqual(merged.map((s) => s.id), ['o1'])
})

test('songs repeated across pages appear once, in first-seen order', () => {
  const a = song('1', 'Alpha', 'X')
  const b = song('2', 'Beta', 'Y')
  const merged = mergeSearchPages([{ songs: [a] }, { songs: [{ ...a, id: '9' }, b] }], 'songs')
  assert.deepEqual(merged.map((s) => s.id), ['1', '2'])
})

test('non-song kinds are unique by id', () => {
  const merged = mergeSearchPages(
    [{ albums: [{ id: '1', title: 'A' }, { id: '2', title: 'B' }] }, { albums: [{ id: '2', title: 'B' }] }],
    'albums'
  )
  assert.deepEqual(merged.map((a) => a.id), ['1', '2'])
})

test('legacy responses that only fill `results` are still read', () => {
  assert.equal(pageItems({ results: [{ id: '1' }] }, 'artists').length, 1)
  assert.deepEqual(pageItems({}, 'songs'), [])
})
