import test from 'node:test'
import assert from 'node:assert/strict'
import { recordToSong } from './offline-storage.ts'

const record = (extra = {}) => ({
  id: '1', title: 'T', artist: 'A', duration: 100, downloadedAt: 1, fileSize: 10, blob: {}, ...extra,
})

test('recordToSong prefers the artwork saved with the download over the (offline-unreachable) CDN URL', () => {
  const song = recordToSong(record({ image: 'https://cdn/x.jpg', imageData: 'data:image/jpeg;base64,AAAA' }))
  assert.equal(song.image, 'data:image/jpeg;base64,AAAA')
})

test('recordToSong falls back to the CDN URL, then to an empty string, and fills optional fields', () => {
  assert.equal(recordToSong(record({ image: 'https://cdn/x.jpg' })).image, 'https://cdn/x.jpg')
  const bare = recordToSong(record())
  assert.deepEqual([bare.image, bare.album, bare.language, bare.downloadUrl], ['', '', '', ''])
})
