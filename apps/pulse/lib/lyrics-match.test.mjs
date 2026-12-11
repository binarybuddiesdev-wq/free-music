import test from 'node:test'
import assert from 'node:assert/strict'
import { coreTitle, declaredLanguage, dominantScript, expectedScript, isSameRecording, pickLyricsMatch, versionWords } from './lyrics-match.ts'

const TELUGU = 'నీ కళ్ళలో నేనున్నానే ఆకాశం లో చుక్కలా మెరిసే నా ప్రాణం నీదే అన్నది'
const TAMIL = 'உன் கண்களில் நானிருக்கிறேன் வானில் நட்சத்திரம் போல மின்னும் என் உயிர் உன்னது'
const HINDI = 'तेरी आँखों में मैं हूँ आसमान में तारों की तरह चमकता मेरा दिल तेरा है'
const ROMAN = 'teri aankhon mein main hoon aasmaan mein taaron ki tarah chamakta mera dil tera hai'

const wanted = { title: 'Kesariya (Telugu Version)', artist: 'Anurag Kulkarni', album: 'Brahmastra (Telugu)', duration: 268 }
const hit = (over) => ({ title: 'Kesariya', artist: 'Anurag Kulkarni', album: '', duration: 268, text: TELUGU, ...over })

test('dominantScript identifies the writing system and refuses to guess on little or mixed text', () => {
  assert.equal(dominantScript(TELUGU), 'telugu')
  assert.equal(dominantScript(TAMIL), 'tamil')
  assert.equal(dominantScript(HINDI), 'devanagari')
  assert.equal(dominantScript(ROMAN), 'latin')
  assert.equal(dominantScript('hi'), null)
  assert.equal(dominantScript(TELUGU + ' ' + TAMIL), null)
})

test('title helpers separate the song from its decoration', () => {
  assert.equal(coreTitle('Kesariya (From "Brahmastra") - Telugu'), 'kesariya')
  assert.deepEqual([...versionWords('Song (Live) - Acoustic')].sort(), ['acoustic', 'live'])
  assert.equal(declaredLanguage('Kesariya (Telugu Version)'), 'telugu')
  assert.equal(declaredLanguage('Kesariya'), null)
})

test('the reported bug: Telugu version must not take the Tamil lyrics, even when the Tamil one is closer in length', () => {
  const expected = expectedScript(wanted.title, null)
  assert.equal(expected, 'telugu')
  const tamil = hit({ text: TAMIL, duration: 268 })
  const telugu = hit({ text: TELUGU, duration: 270 })
  assert.equal(isSameRecording(wanted, tamil, { expected }), false)
  assert.equal(pickLyricsMatch(wanted, [tamil, telugu], { expected }), telugu)
  assert.equal(pickLyricsMatch(wanted, [tamil], { expected }), null) // no lyrics beats wrong lyrics
})

test('an unmarked title uses the recording\'s own YouTube Music lyrics to know its language', () => {
  const plain = { ...wanted, title: 'Kesariya' }
  const expected = expectedScript(plain.title, TELUGU)
  assert.equal(expected, 'telugu')
  assert.equal(pickLyricsMatch(plain, [hit({ text: TAMIL }), hit({ text: HINDI })], { expected }), null)
  assert.ok(pickLyricsMatch(plain, [hit({ text: TAMIL }), hit({ text: TELUGU })], { expected }))
})

test('a hit that names a different language is rejected even without lyric text to compare', () => {
  assert.equal(isSameRecording(wanted, hit({ title: 'Kesariya (Tamil Version)', text: '' }), { expected: 'telugu' }), false)
})

test('romanised lyrics are allowed for a non-Latin recording (many catalogues transliterate)', () => {
  assert.equal(isSameRecording({ ...wanted, title: 'Kesariya', album: '' }, hit({ text: ROMAN }), { expected: 'devanagari' }), true)
})

test('different version words (live, remix…) are different recordings', () => {
  const studio = { ...wanted, title: 'Song' }
  assert.equal(isSameRecording(studio, hit({ title: 'Song (Live)', text: ROMAN }), { expected: null }), false)
  assert.equal(isSameRecording(studio, hit({ title: 'Song', text: ROMAN }), { expected: null }), true)
})

test('artist must overlap and length must be within 3 seconds', () => {
  const w = { ...wanted, title: 'Kesariya' }
  assert.equal(isSameRecording(w, hit({ artist: 'Someone Else' }), { expected: null }), false)
  assert.equal(isSameRecording(w, hit({ artist: 'Anurag Kulkarni, Other' }), { expected: null }), true)
  assert.equal(isSameRecording(w, hit({ duration: 272 }), { expected: null }), false)
  assert.equal(isSameRecording(w, hit({ duration: 270 }), { expected: null }), true)
  assert.equal(isSameRecording({ ...w, duration: 0 }, hit({ duration: 500 }), { expected: null }), true) // unknown length: do not reject
})

test('among valid candidates the closest length wins, and a matching album breaks ties', () => {
  const w = { ...wanted, title: 'Kesariya' }
  const far = hit({ duration: 266, album: 'Other' })
  const near = hit({ duration: 268, album: 'Other' })
  assert.equal(pickLyricsMatch(w, [far, near], { expected: null }), near)
  const sameAlbum = hit({ duration: 269, album: 'Brahmastra (Telugu)' })
  assert.equal(pickLyricsMatch(w, [hit({ duration: 269, album: 'x' }), sameAlbum], { expected: null }), sameAlbum)
})
