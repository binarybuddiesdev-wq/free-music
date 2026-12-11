import test from 'node:test'
import assert from 'node:assert/strict'
import { pickCounterpart, songName, versionTolerance } from './version-match.ts'

test('songName finds the song inside "Artist - Song (Official Video)"', () => {
  assert.equal(songName('Arijit Singh - Kesariya (Official Video)', 'Arijit Singh'), 'kesariya')
  assert.equal(songName('Kesariya (From "Brahmastra")', 'Arijit Singh'), 'kesariya')
  assert.equal(songName('Kesariya | Arijit Singh', 'Arijit Singh'), 'kesariya')
  assert.equal(songName('Song - Live', 'Someone'), 'song') // no artist in the title: the first part is the song
})

test('pickCounterpart takes the same song by an overlapping artist with the closest length', () => {
  const wanted = { title: 'Kesariya', artist: 'Arijit Singh', duration: 268 }
  const video = { title: 'Kesariya (Official Video)', artist: 'Arijit Singh', duration: 275 }
  const farther = { title: 'Kesariya (Official Video)', artist: 'Arijit Singh', duration: 290 }
  assert.equal(pickCounterpart(wanted, [farther, video]), video)
})

test('pickCounterpart rejects other songs, other artists and lengths that are too different', () => {
  const wanted = { title: 'Kesariya', artist: 'Arijit Singh', duration: 268 }
  assert.equal(pickCounterpart(wanted, [{ title: 'Deva Deva', artist: 'Arijit Singh', duration: 268 }]), null)
  assert.equal(pickCounterpart(wanted, [{ title: 'Kesariya', artist: 'Cover Band', duration: 268 }]), null)
  assert.equal(pickCounterpart(wanted, [{ title: 'Kesariya (Official Video)', artist: 'Arijit Singh', duration: 268 + 200 }]), null)
  assert.equal(pickCounterpart(wanted, []), null)
})

test('unknown lengths do not disqualify a candidate', () => {
  assert.ok(pickCounterpart({ title: 'Song', artist: 'A', duration: 0 }, [{ title: 'Song', artist: 'A', duration: 200 }]))
})

test('tolerance grows with track length but has a floor', () => {
  assert.equal(versionTolerance(60), 25)
  assert.equal(versionTolerance(400), 60)
})

test('lyric videos, covers and other fan uploads are not the music video', () => {
  const wanted = { title: 'Kesariya', artist: 'Arijit Singh', duration: 268 }
  const lyric = { title: 'Kesariya (Lyrics) | Arijit Singh', artist: 'Arijit Singh', duration: 268 }
  const official = { title: 'Kesariya (Official Video)', artist: 'Arijit Singh', duration: 272 }
  assert.equal(pickCounterpart(wanted, [lyric]), null)
  assert.equal(pickCounterpart(wanted, [lyric, official]), official)
  // …unless the playing track is itself that kind of upload
  assert.equal(pickCounterpart({ ...wanted, title: 'Kesariya (Lyrics)' }, [lyric]), lyric)
})
