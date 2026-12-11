/**
 * Deciding whether a lyrics record belongs to the recording that is playing. A song often exists in several versions
 * (language dubs, remixes, live takes) that share a title and artist, so a title search alone can return the wrong
 * one. Every check here is a requirement: a candidate that fails any of them is rejected rather than ranked lower,
 * because lyrics for the wrong version are worse than no lyrics.
 *
 * Pure functions only (no framework or network imports) so they can be unit-tested.
 */

export interface WantedTrack {
  title: string
  artist: string
  album: string
  /** Seconds; 0 when unknown. */
  duration: number
}

export interface Candidate {
  title: string
  artist: string
  album: string
  duration: number
  /** The lyric text (plain or synced), used to tell which language it is written in. */
  text: string
}

/** How far a candidate's length may differ from the playing recording, in seconds. */
export const DURATION_TOLERANCE = 3

const VERSION_WORDS = new Set([
  'live', 'remix', 'remixed', 'mix', 'acoustic', 'unplugged', 'instrumental', 'karaoke', 'cappella', 'acapella',
  'demo', 'edit', 'cover', 'sped', 'slowed', 'reverb', 'nightcore', 'lofi', 'orchestral', 'extended', 'reprise',
  'unwind', 'mashup', 'cut',
])

/** Language names that appear in titles ("Kesariya (Telugu Version)") mapped to the writing system they use. */
const LANGUAGE_SCRIPT: Record<string, Script> = {
  telugu: 'telugu', tamil: 'tamil', kannada: 'kannada', malayalam: 'malayalam',
  hindi: 'devanagari', marathi: 'devanagari', nepali: 'devanagari', sanskrit: 'devanagari',
  bengali: 'bengali', bangla: 'bengali', punjabi: 'gurmukhi', gujarati: 'gujarati',
  urdu: 'arabic', arabic: 'arabic', korean: 'hangul', japanese: 'kana', chinese: 'han', mandarin: 'han',
  russian: 'cyrillic', english: 'latin', spanish: 'latin', french: 'latin', german: 'latin', portuguese: 'latin',
}

export type Script = 'telugu' | 'tamil' | 'kannada' | 'malayalam' | 'devanagari' | 'bengali' | 'gurmukhi' | 'gujarati' | 'arabic' | 'hangul' | 'kana' | 'han' | 'cyrillic' | 'latin'

const SCRIPT_TESTS: [Script, RegExp][] = [
  ['telugu', /\p{Script=Telugu}/gu], ['tamil', /\p{Script=Tamil}/gu], ['kannada', /\p{Script=Kannada}/gu],
  ['malayalam', /\p{Script=Malayalam}/gu], ['devanagari', /\p{Script=Devanagari}/gu], ['bengali', /\p{Script=Bengali}/gu],
  ['gurmukhi', /\p{Script=Gurmukhi}/gu], ['gujarati', /\p{Script=Gujarati}/gu], ['arabic', /\p{Script=Arabic}/gu],
  ['hangul', /\p{Script=Hangul}/gu], ['kana', /[\p{Script=Hiragana}\p{Script=Katakana}]/gu], ['han', /\p{Script=Han}/gu],
  ['cyrillic', /\p{Script=Cyrillic}/gu], ['latin', /\p{Script=Latin}/gu],
]

/** The writing system most of `text` is in, or null when there is too little text or no clear majority. */
export function dominantScript(text: string): Script | null {
  let best: Script | null = null
  let bestCount = 0
  let total = 0
  for (const [script, test] of SCRIPT_TESTS) {
    const count = text.match(test)?.length ?? 0
    total += count
    if (count > bestCount) { best = script; bestCount = count }
  }
  return total >= 20 && bestCount / total >= 0.6 ? best : null
}

/** Lower case, accents removed, letters and digits only. */
export function normalize(value: string): string {
  return value.normalize('NFD').replace(/\p{Mn}+/gu, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
}

const BRACKETED = /[([][^)\]]*[)\]]/g
/** The text that is not decoration: no "(From …)", "(Telugu Version)" or " - Remastered" parts. */
export const coreTitle = (title: string): string => normalize(title.replace(BRACKETED, ' ').split(' - ')[0]) || normalize(title)

/** Words in the decoration of a title: the bracketed parts and anything after " - ". */
function decoration(title: string): string[] {
  const dash = title.indexOf(' - ')
  return normalize(`${(title.match(BRACKETED) ?? []).join(' ')} ${dash >= 0 ? title.slice(dash + 3) : ''}`).split(' ').filter(Boolean)
}

export const versionWords = (title: string): Set<string> => new Set(decoration(title).filter((w) => VERSION_WORDS.has(w)))

/** The language a title declares ("… (Telugu Version)"), or null. */
export function declaredLanguage(title: string): string | null {
  return decoration(title).find((w) => w in LANGUAGE_SCRIPT) ?? null
}

const ARTIST_SEPARATORS = /\s*(?:,|&|;|\/|\s+and\s+|\s+x\s+|\s+with\s+|\s+feat\.?\s+|\s+ft\.?\s+)\s*/i
export const artistSet = (artist: string): Set<string> => new Set(artist.split(ARTIST_SEPARATORS).map(normalize).filter(Boolean))
const sameSet = (a: Set<string>, b: Set<string>): boolean => a.size === b.size && [...a].every((x) => b.has(x))
const isIndic = (s: Script): boolean => s !== 'latin'

/**
 * The writing system lyrics for this recording should be in: the language the title declares if it names one,
 * otherwise the script of text known to belong to this exact recording (YouTube Music's own lyrics for the video).
 */
export function expectedScript(title: string, knownLyrics: string | null): Script | null {
  const declared = declaredLanguage(title)
  if (declared) return LANGUAGE_SCRIPT[declared]
  return knownLyrics ? dominantScript(knownLyrics) : null
}

/** Two non-Latin scripts that differ mean different languages. Latin vs anything is allowed: songs are romanised. */
const scriptsConflict = (a: Script | null, b: Script | null): boolean => a !== null && b !== null && isIndic(a) && isIndic(b) && a !== b

export interface MatchOptions {
  expected: Script | null
}

/** True when two credit lines share at least one artist ("A, B" overlaps "B & C"). */
export function artistsOverlap(a: string, b: string): boolean {
  const left = artistSet(a)
  return !left.size || [...artistSet(b)].some((x) => left.has(x))
}

/** True when the candidate can be this recording. */
export function isSameRecording(wanted: WantedTrack, hit: Candidate, { expected }: MatchOptions): boolean {
  if (!hit.title || coreTitle(hit.title) !== coreTitle(wanted.title)) return false
  if (!sameSet(versionWords(hit.title), versionWords(wanted.title))) return false

  const wantedArtists = artistSet(wanted.artist)
  if (wantedArtists.size && ![...artistSet(hit.artist)].some((a) => wantedArtists.has(a))) return false

  if (wanted.duration > 0 && hit.duration > 0 && Math.abs(hit.duration - wanted.duration) > DURATION_TOLERANCE) return false

  // Two different declared languages are two different recordings even when everything else lines up
  const hitLanguage = declaredLanguage(hit.title)
  const wantedLanguage = declaredLanguage(wanted.title)
  if (hitLanguage && wantedLanguage && hitLanguage !== wantedLanguage) return false

  return !scriptsConflict(expected, dominantScript(hit.text))
}

/** The best candidate that is the same recording (closest length, then same album, then same script), or null. */
export function pickLyricsMatch<T extends Candidate>(wanted: WantedTrack, hits: T[], options: MatchOptions): T | null {
  const wantedAlbum = normalize(wanted.album)
  const score = (hit: T): number => {
    const distance = wanted.duration > 0 && hit.duration > 0 ? Math.abs(hit.duration - wanted.duration) : DURATION_TOLERANCE
    const albumBonus = wantedAlbum && normalize(hit.album) === wantedAlbum ? -0.5 : 0
    const scriptBonus = options.expected && dominantScript(hit.text) === options.expected ? -0.25 : 0
    return distance + albumBonus + scriptBonus
  }
  return hits.filter((h) => isSameRecording(wanted, h, options)).sort((a, b) => score(a) - score(b))[0] ?? null
}
