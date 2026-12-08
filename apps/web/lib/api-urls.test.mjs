import test from 'node:test'
import assert from 'node:assert/strict'
import { recommendationsUrl } from './api-urls.ts'

test('recommendationsUrl encodes all params', () => {
  assert.equal(
    recommendationsUrl({ id: 'a b', artist: 'S. P. Balu & Co', language: 'telugu' }),
    '/api/search?recommendSongId=a%20b&artist=S.%20P.%20Balu%20%26%20Co&lang=telugu'
  )
})

test('recommendationsUrl defaults language to telugu', () => {
  assert.match(recommendationsUrl({ id: '1', artist: 'x', language: '' }), /&lang=telugu$/)
})

test('searchUrl encodes the query, keeps optional params out when unset', async () => {
  const { searchUrl } = await import('./api-urls.ts')
  assert.equal(searchUrl({ q: 'a&b c', lang: 'hindi' }), '/api/search?q=a%26b%20c&lang=hindi')
  assert.equal(
    searchUrl({ q: 'x', lang: 'tamil', type: 'albums', page: 3, suggest: true }),
    '/api/search?q=x&lang=tamil&type=albums&page=3&suggest=1'
  )
})

test('artist, lyrics and video URLs encode every value', async () => {
  const { artistUrl, lyricsUrl, videoIdUrl } = await import('./api-urls.ts')
  assert.equal(artistUrl('a/b?c'), '/api/search?artistId=a%2Fb%3Fc')
  assert.equal(lyricsUrl({ title: 'T 1', artist: 'A&B', duration: 215 }), '/api/lyrics?title=T%201&artist=A%26B&duration=215')
  assert.equal(videoIdUrl({ title: 'x y', artist: 'z' }), '/api/video-id?title=x%20y&artist=z')
})
