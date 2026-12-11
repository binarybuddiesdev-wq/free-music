import test from 'node:test'
import assert from 'node:assert/strict'
import { isVideoId, sharpCover, formatTime, isMediaHost, secondsUntilExpiry, parseLrc, activeLineIndex, cleanTitle, boundRange } from './media.ts'

test('isVideoId accepts only 11-char ids', () => {
  assert.equal(isVideoId('NJAv_7lHUIU'), true)
  assert.equal(isVideoId('short'), false)
  assert.equal(isVideoId('NJAv_7lHUIU/../x'), false)
  assert.equal(isVideoId(null), false)
})

test('sharpCover upsizes googleusercontent covers only', () => {
  assert.equal(sharpCover('https://yt3.googleusercontent.com/abc=w120-h120-l90-rj'), 'https://yt3.googleusercontent.com/abc=w544-h544-l90-rj')
  assert.equal(sharpCover('https://i.ytimg.com/vi/x/hq.jpg'), 'https://i.ytimg.com/vi/x/hq.jpg')
  assert.equal(sharpCover(''), '')
})

test('formatTime', () => {
  assert.equal(formatTime(0), '0:00')
  assert.equal(formatTime(65.9), '1:05')
  assert.equal(formatTime(Number.NaN), '0:00')
})

test('isMediaHost only allows https googlevideo hosts', () => {
  assert.equal(isMediaHost('https://rr1---sn-5ju.googlevideo.com/videoplayback?x=1'), true)
  assert.equal(isMediaHost('http://rr1.googlevideo.com/x'), false)
  assert.equal(isMediaHost('https://evil.com/googlevideo.com'), false)
  assert.equal(isMediaHost('https://googlevideo.com.evil.com/x'), false)
  assert.equal(isMediaHost('not a url'), false)
})

test('secondsUntilExpiry reads the expire parameter with a margin', () => {
  const now = 1_000_000 * 1000
  assert.equal(secondsUntilExpiry('https://a.googlevideo.com/v?expire=1010000', now, 300), 9700)
  assert.equal(secondsUntilExpiry('https://a.googlevideo.com/v?expire=1000100', now, 300), 0)
  assert.equal(secondsUntilExpiry('https://a.googlevideo.com/v', now), 3600)
})

test('parseLrc handles multiple stamps, metadata tags and ordering', () => {
  const lines = parseLrc('[ar:Someone]\n[00:12.50]second\n[00:01.00][00:30.00]first and again\n[01:02]third')
  assert.deepEqual(lines.map((l) => [l.time, l.text]), [[1, 'first and again'], [12.5, 'second'], [30, 'first and again'], [62, 'third']])
})

test('activeLineIndex', () => {
  const lines = [{ time: 1 }, { time: 5 }, { time: 9 }]
  assert.equal(activeLineIndex(lines, 0), -1)
  assert.equal(activeLineIndex(lines, 1), 0)
  assert.equal(activeLineIndex(lines, 8.9), 1)
  assert.equal(activeLineIndex(lines, 100), 2)
  assert.equal(activeLineIndex([], 5), -1)
})

test('cleanTitle strips decorations but keeps real titles', () => {
  assert.equal(cleanTitle('Kesariya (From "Brahmastra")'), 'Kesariya')
  assert.equal(cleanTitle('Song Name (Official Video)'), 'Song Name')
  assert.equal(cleanTitle('Plain Title'), 'Plain Title')
  assert.equal(cleanTitle('(Official Video)'), '(Official Video)')
})

test('boundRange turns open-ended and oversized ranges into bounded chunks', () => {
  const MB = 1024 * 1024
  const C = MB
  assert.deepEqual(boundRange(null), { start: 0, end: MB - 1 })
  assert.deepEqual(boundRange('bytes=0-'), { start: 0, end: MB - 1 })
  assert.deepEqual(boundRange('bytes=1000-1999'), { start: 1000, end: 1999 })
  assert.deepEqual(boundRange('bytes=5000000-'), { start: 5000000, end: 5000000 + MB - 1 })
  assert.deepEqual(boundRange('bytes=0-99999999'), { start: 0, end: MB - 1 })
  assert.equal(boundRange('bytes=-500'), null)
  assert.equal(boundRange('bytes=10-5'), null)
  assert.equal(boundRange('garbage'), null)
})
