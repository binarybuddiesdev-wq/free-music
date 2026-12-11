import test from 'node:test'
import assert from 'node:assert/strict'
import { md5 } from './md5.ts'
import { sameSong, advancePlayTimer, lastfmSignature, newPlayTimer, primaryArtist, scrobbleThreshold } from './scrobble-rules.ts'

test('md5 matches the standard test vectors', () => {
  assert.equal(md5(''), 'd41d8cd98f00b204e9800998ecf8427e')
  assert.equal(md5('abc'), '900150983cd24fb0d6963f7d28e17f72')
  assert.equal(md5('The quick brown fox jumps over the lazy dog'), '9e107d9d372bb6826bd81d3542a419d6')
  assert.equal(md5('12345678901234567890123456789012345678901234567890123456789012345678901234567890'), '57edf4a22be3c955ac49da2e2107b67a')
  assert.equal(md5('message digest'), 'f96b697d7cb7938d525a2f31aaf161d0')
  assert.equal(md5('a'), '0cc175b9c0f1b6a831c399e269772661')
})

test('scrobble threshold', () => {
  assert.equal(scrobbleThreshold(20), null)
  assert.equal(scrobbleThreshold(NaN), null)
  assert.equal(scrobbleThreshold(200), 100)
  assert.equal(scrobbleThreshold(900), 240)
})

test('play timer counts real listening only', () => {
  let t = newPlayTimer()
  for (const p of [0, 1, 2, 3]) t = advancePlayTimer(t, p, true)
  assert.equal(t.played, 3)
  t = advancePlayTimer(t, 120, true) // seek forward
  assert.equal(t.played, 3)
  t = advancePlayTimer(t, 121, false) // paused: no credit
  assert.equal(t.played, 3)
  t = advancePlayTimer(t, 50, true) // seek back
  assert.equal(t.played, 3)
  t = advancePlayTimer(t, 51, true)
  assert.equal(t.played, 4)
})

test('last.fm signature and artist', () => {
  const sig = lastfmSignature({ method: 'auth.getSession', api_key: 'k', token: 't', format: 'json' }, 's')
  assert.equal(sig, md5('api_keykmethodauth.getSessiontokent' + 's'))
  assert.equal(primaryArtist('Arijit Singh, Shreya Ghoshal'), 'Arijit Singh')
  assert.equal(primaryArtist('A & B'), 'A')
  assert.equal(primaryArtist('Solo'), 'Solo')
})

test('a song and its video are the same listen', () => {
  assert.equal(sameSong({ title: 'Kesariya (From "Brahmastra")', artist: 'Arijit Singh' }, { title: 'Kesariya (Official Video)', artist: 'Arijit Singh' }), true)
  assert.equal(sameSong({ title: 'Kesariya', artist: 'Arijit Singh' }, { title: 'Apna Bana Le', artist: 'Arijit Singh' }), false)
})
