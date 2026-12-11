import 'server-only'
import { Innertube } from 'youtubei.js'
import type { AudioQuality, Lyrics, Shelf, StreamInfo, Track } from './types'
import type { Card } from './ytm-types'
import { normalize } from './lyrics-match'
import { pickCounterpart, songName } from './version-match'
import { expectedScript, pickLyricsMatch, type Candidate, type Script, type WantedTrack } from './lyrics-match'
import { cleanTitle, isMediaHost, parseLrc, secondsUntilExpiry, sharpCover } from './media'

/**
 * Everything that talks to YouTube Music lives here (server only):
 *  - search / browse through InnerTube (YouTube Music's own web API),
 *  - turning a video id into a playable audio URL (the player's signature is deciphered by youtubei.js),
 *  - lyrics from several providers.
 * Unofficial and unaffiliated with YouTube; it can break when YouTube changes. Personal use.
 */

export type { Card }
export interface HomeShelf { title: string; cards: Card[]; tracks: Track[] }
export interface Collection { title: string; subtitle: string; cover: string; tracks: Track[] }

let clientPromise: Promise<Innertube> | null = null

export function getClient(): Promise<Innertube> {
  clientPromise ??= Innertube.create({ retrieve_player: true, generate_session_locally: true }).catch((err) => {
    clientPromise = null // let the next request retry instead of caching the failure
    throw err
  })
  return clientPromise
}

let streamClientPromise: Promise<Innertube> | null = null
let streamClientAt = 0
/** YouTube rotates its player script; a session that lives for hours starts producing URLs that fail. */
const STREAM_CLIENT_MAX_AGE_MS = 3 * 3_600_000
const STREAM_RESET_COOLDOWN_MS = 5 * 60_000
/** Stream lookups need a session YouTube issued itself: visionOS requests from a locally generated one get no audio. */
function getStreamClient(): Promise<Innertube> {
  if (streamClientPromise && Date.now() - streamClientAt > STREAM_CLIENT_MAX_AGE_MS) streamClientPromise = null
  if (!streamClientPromise) streamClientAt = Date.now()
  streamClientPromise ??= Innertube.create({ retrieve_player: true }).catch((err) => {
    streamClientPromise = null
    throw err
  })
  return streamClientPromise
}

// Loosely-typed views of InnerTube nodes. The library's own types are huge unions; these are the fields we read.
interface Thumb { url: string; width?: number }
interface Named { name?: string }
interface RawItem {
  id?: string
  item_type?: string
  title?: string | { text?: string }
  name?: string
  artists?: Named[]
  authors?: Named[]
  author?: Named | string
  album?: Named
  duration?: { seconds?: number } | number
  thumbnails?: Thumb[]
  thumbnail?: { contents?: Thumb[] } | Thumb[]
  subtitle?: { text?: string }
  endpoint?: { payload?: { browseId?: string; videoId?: string } }
}

function text(value: RawItem['title']): string {
  if (!value) return ''
  return typeof value === 'string' ? value : (value.text ?? '')
}

function bestThumb(item: RawItem): string {
  const list = item.thumbnails ?? (Array.isArray(item.thumbnail) ? item.thumbnail : item.thumbnail?.contents) ?? []
  if (list.length === 0) return ''
  const sorted = [...list].sort((a, b) => (b.width ?? 0) - (a.width ?? 0))
  return sharpCover(sorted[0].url)
}

function toTrack(item: RawItem, fallback?: { artists?: string; album?: string; cover?: string }): Track | null {
  const id = item.id ?? item.endpoint?.payload?.videoId
  const title = text(item.title)
  if (!id || id.length !== 11 || !title) return null
  const names = (item.artists ?? item.authors ?? []).map((a) => a.name).filter(Boolean)
  const single = typeof item.author === 'string' ? item.author : item.author?.name
  const dur = typeof item.duration === 'number' ? item.duration : (item.duration?.seconds ?? 0)
  return {
    id,
    title,
    artists: names.join(', ') || single || fallback?.artists || '',
    album: item.album?.name ?? fallback?.album ?? '',
    duration: dur,
    cover: bestThumb(item) || fallback?.cover || `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
    ...(item.item_type === 'video' ? { video: true } : {}),
  }
}

export async function searchTracks(query: string, type: 'song' | 'video' = 'song'): Promise<Track[]> {
  const yt = await getClient()
  const res = await yt.music.search(query, { type })
  const shelf = type === 'video' ? res.videos : res.songs
  const items = (shelf?.contents ?? res.contents?.[0]?.contents ?? []) as unknown as RawItem[]
  const seen = new Set<string>()
  const tracks: Track[] = []
  for (const item of items) {
    const track = toTrack(item)
    if (track && !seen.has(track.id)) { seen.add(track.id); tracks.push(track) }
  }
  return tracks
}

export async function searchSuggestions(query: string): Promise<string[]> {
  const yt = await getClient()
  const sections = await yt.music.getSearchSuggestions(query)
  const out: string[] = []
  for (const section of sections as unknown as { contents?: { suggestion?: { text?: string } }[] }[]) {
    for (const c of section.contents ?? []) if (c.suggestion?.text) out.push(c.suggestion.text)
  }
  return out.slice(0, 8)
}

function toCard(item: RawItem): Card | null {
  const type = item.item_type
  const kind = type === 'playlist' || type === 'album' || type === 'artist' ? type : null
  if (!kind || !item.id) return null
  const title = text(item.title) || item.name || ''
  if (!title) return null
  return { kind, id: item.id, title, subtitle: item.subtitle?.text ?? '', cover: bestThumb(item) }
}

export async function homeFeed(): Promise<HomeShelf[]> {
  const yt = await getClient()
  let feed = await yt.music.getHomeFeed()
  const shelves: HomeShelf[] = []
  for (let page = 0; page < 3; page++) {
    for (const section of feed.sections ?? []) {
      const sec = section as unknown as { header?: { title?: { text?: string } }; contents?: RawItem[] }
      const title = sec.header?.title?.text
      if (!title || !sec.contents) continue
      const cards: Card[] = []
      const tracks: Track[] = []
      for (const item of sec.contents) {
        const card = toCard(item)
        if (card) { cards.push(card); continue }
        const track = toTrack(item)
        if (track) tracks.push(track)
      }
      if (cards.length + tracks.length > 0) shelves.push({ title, cards, tracks })
    }
    if (shelves.length >= 6 || !feed.has_continuation) break
    try {
      feed = await feed.getContinuation()
    } catch {
      break // YouTube sometimes answers a continuation with nothing; the shelves we already have are enough
    }
  }
  // An anonymous session often gets only a couple of shelves; top them up so Home is never bare
  if (shelves.length < 4) {
    const extras = [
      ['Trending now', 'trending songs this week'],
      ['Telugu hits', 'latest telugu songs'],
      ['Hindi romantic', 'hindi romantic songs'],
      ['Chill', 'chill lofi songs'],
    ] as const
    const have = new Set(shelves.map((s) => s.title))
    const results = await Promise.allSettled(extras.filter(([t]) => !have.has(t)).map(async ([title, q]) => ({ title, cards: [] as Card[], tracks: (await searchTracks(q)).slice(0, 12) })))
    for (const r of results) if (r.status === 'fulfilled' && r.value.tracks.length) shelves.push(r.value)
  }
  return shelves
}

export async function collection(kind: 'playlist' | 'album', id: string): Promise<Collection> {
  const yt = await getClient()
  if (kind === 'album') {
    const album = await yt.music.getAlbum(id)
    const header = album.header as unknown as RawItem & { subtitle?: { text?: string } }
    const cover = bestThumb(header)
    const tracks = (album.contents as unknown as RawItem[]).map((i) => toTrack(i, { album: text(header.title), cover })).filter((t): t is Track => !!t)
    return { title: text(header.title), subtitle: header.subtitle?.text ?? '', cover, tracks }
  }
  const playlist = await yt.music.getPlaylist(id)
  const header = playlist.header as unknown as RawItem & { subtitle?: { text?: string } }
  const tracks = (playlist.items as unknown as RawItem[] | undefined ?? []).map((i) => toTrack(i)).filter((t): t is Track => !!t)
  return { title: text(header?.title), subtitle: header?.subtitle?.text ?? '', cover: header ? bestThumb(header) : '', tracks }
}

/** Radio: what plays next after a track ends (YouTube Music's "up next"). */
export async function upNext(videoId: string): Promise<Track[]> {
  const yt = await getClient()
  const panel = await yt.music.getUpNext(videoId)
  const items = (panel.contents ?? []) as unknown as { video_id?: string; title?: { text?: string } | string; artists?: Named[]; thumbnail?: Thumb[]; duration?: { seconds?: number } }[]
  const tracks: Track[] = []
  for (const it of items) {
    if (!it.video_id || it.video_id === videoId) continue
    tracks.push({
      id: it.video_id,
      title: typeof it.title === 'string' ? it.title : (it.title?.text ?? ''),
      artists: (it.artists ?? []).map((a) => a.name).filter(Boolean).join(', '),
      album: '',
      duration: it.duration?.seconds ?? 0,
      cover: it.thumbnail?.length ? sharpCover(it.thumbnail[it.thumbnail.length - 1].url) : `https://i.ytimg.com/vi/${it.video_id}/hqdefault.jpg`,
    })
  }
  return tracks
}

// ── Streams ────────────────────────────────────────────────────────────────

export type StreamQuality = Exclude<AudioQuality, 'auto'>
export type StreamKind = 'audio' | 'video'
interface ResolvedStream { url: string; mime: string; expiresAt: number; info: StreamInfo }
interface StreamOptions { fresh?: boolean; quality?: StreamQuality; kind?: StreamKind; height?: number }
const streamCache = new Map<string, ResolvedStream>()
const inflight = new Map<string, Promise<ResolvedStream>>()
const MAX_CACHED = 200
/** Video height used when the viewer has not picked one. */
export const DEFAULT_VIDEO_HEIGHT = 720

interface FormatLike {
  mime_type: string
  has_video?: boolean
  has_audio?: boolean
  height?: number
  fps?: number
  bitrate: number
  average_bitrate?: number
  audio_sample_rate?: number
  audio_channels?: number
  loudness_db?: number
}

/** Video-only H.264 formats (they play in every browser), sorted by height. */
function videoFormats<F extends FormatLike>(formats: F[]): F[] {
  return formats.filter((f) => f.has_video && !f.has_audio && f.mime_type.includes('avc1') && f.height).sort((a, b) => (a.height ?? 0) - (b.height ?? 0))
}

/** The best format at or below `target`, or the smallest one when everything is taller. */
export function pickVideoFormat<F extends FormatLike>(formats: F[], target: number): F | undefined {
  const list = videoFormats(formats)
  const fit = list.filter((f) => (f.height ?? 0) <= target)
  return fit.length ? fit[fit.length - 1] : list[0]
}

/**
 * The visionOS InnerTube client returns plain, directly playable URLs that googlevideo serves in full at any offset.
 * Measured: the iOS and Android VR clients are cut off after about 1 MiB, and the web clients return no URLs without
 * proof-of-origin tokens. Concurrent requests for one stream share a single lookup.
 */
export async function resolveStream(videoId: string, { fresh = false, quality = 'high', kind = 'audio', height = DEFAULT_VIDEO_HEIGHT }: StreamOptions = {}): Promise<ResolvedStream> {
  const key = kind === 'video' ? `${videoId}:v${height}` : `${videoId}:${quality}`
  const hit = streamCache.get(key)
  if (!fresh && hit && hit.expiresAt > Date.now()) return hit
  const pending = inflight.get(key)
  if (pending && !fresh) return pending

  const job = (async () => {
    const yt = await getStreamClient()
    const info = await yt.getBasicInfo(videoId, { client: 'VISIONOS' })
    const format = (kind === 'video'
      ? pickVideoFormat(info.streaming_data?.adaptive_formats ?? [], height)
      : info.chooseFormat({ type: 'audio', quality: quality === 'low' ? 'bestefficiency' : 'best' })) as (typeof info.streaming_data extends infer D ? D extends { adaptive_formats: (infer F)[] } ? F : never : never) | undefined
    if (!format) throw new Error(kind === 'video' ? 'No video stream for this track' : 'No playable audio stream for this video')
    const url = await format.decipher(yt.session.player)
    if (!url || !isMediaHost(url)) throw new Error('No playable stream for this video')
    const mime = format.mime_type.split(';')[0] || (kind === 'video' ? 'video/mp4' : 'audio/mp4')
    const heights = kind === 'video' ? [...new Set(videoFormats(info.streaming_data?.adaptive_formats ?? []).map((f) => f.height as number))] : undefined
    const resolved: ResolvedStream = {
      url,
      mime,
      expiresAt: Date.now() + secondsUntilExpiry(url) * 1000,
      info: {
        mime,
        codec: /codecs="([^"]+)"/.exec(format.mime_type)?.[1] ?? mime,
        bitrate: Math.round((format.average_bitrate ?? format.bitrate) / 1000),
        sampleRate: format.audio_sample_rate ?? null,
        channels: format.audio_channels ?? null,
        loudnessDb: typeof format.loudness_db === 'number' ? format.loudness_db : null,
        quality,
        ...(kind === 'video' ? { heights, height: format.height } : {}),
      },
    }
    if (streamCache.size >= MAX_CACHED) streamCache.delete(streamCache.keys().next().value as string)
    streamCache.set(key, resolved)
    return resolved
  })().finally(() => inflight.delete(key))
  inflight.set(key, job)
  return job
}

/** Throws away the stream session so the next lookup starts a new one (used when fresh URLs keep failing). */
export function resetStreamClient(): void {
  // One reset per cooldown: a client asking for broken videos must not be able to churn the shared session
  if (Date.now() - streamClientAt < STREAM_RESET_COOLDOWN_MS) return
  streamClientPromise = null
}

export function forgetStream(videoId: string): void {
  for (const key of [...streamCache.keys()]) if (key.startsWith(`${videoId}:`)) streamCache.delete(key)
}

// ── Song / video pairs ─────────────────────────────────────────────────────

const counterpartCache = new Map<string, { track: Track | null; until: number }>()

/**
 * The other version of a track: a song's official video, or a video's album track. YouTube only publishes the pairing
 * to signed-in sessions, so candidates come from a search and are accepted when title, artist and length agree.
 */
export async function counterpartOf(track: { id: string; title: string; artist: string; duration: number }, want: 'song' | 'video'): Promise<Track | null> {
  // The answer depends on the title, artist and length the caller sent, so those are part of the key: a request
  // with different (or invented) metadata can never read or overwrite another request's cached pairing
  const key = [track.id, want, songName(track.title, track.artist), normalize(track.artist), Math.round(track.duration / 5)].join('|')
  const hit = counterpartCache.get(key)
  if (hit && hit.until > Date.now()) return hit.track
  const name = songName(track.title, track.artist)
  const hits = await searchTracks(`${name} ${track.artist.split(',')[0]}`.trim(), want)
  const best = pickCounterpart({ title: track.title, artist: track.artist, duration: track.duration }, hits.filter((t) => t.id !== track.id).map((t) => ({ ...t, artist: t.artists })))
  const found = best ? hits.find((t) => t.id === best.id) ?? null : null
  if (counterpartCache.size > 500) counterpartCache.clear()
  counterpartCache.set(key, { track: found, until: Date.now() + (found ? 3_600_000 : 600_000) })
  return found
}

// ── Lyrics ─────────────────────────────────────────────────────────────────

interface LrclibRecord {
  trackName?: string
  artistName?: string
  albumName?: string
  duration?: number
  syncedLyrics?: string | null
  plainLyrics?: string | null
}

const stripStamps = (lrc: string): string => lrc.replace(/\[[^\]]*\]/g, '')

const toCandidate = (r: LrclibRecord): (Candidate & { record: LrclibRecord }) => ({
  title: r.trackName ?? '',
  artist: r.artistName ?? '',
  album: r.albumName ?? '',
  duration: r.duration ?? 0,
  text: stripStamps(r.syncedLyrics || r.plainLyrics || ''),
  record: r,
})

async function lrclibJson<T>(path: string, params: Record<string, string>): Promise<T | null> {
  const res = await fetch(`https://lrclib.net/api/${path}?${new URLSearchParams(params)}`, { signal: AbortSignal.timeout(6000), headers: { 'User-Agent': 'Pulse (personal music player)' } })
  return res.ok ? ((await res.json()) as T) : null
}

/**
 * Lyrics from LRCLIB for exactly this recording. Candidates come from an exact lookup and two searches (so a title
 * with "(From …)" noise still finds its record), then only records that pass `isSameRecording` are considered: same
 * title and version, overlapping artist, length within 3s, and not written in a different language.
 */
async function fromLrclib(wanted: WantedTrack, expected: Script | null): Promise<Lyrics | null> {
  const primaryArtist = wanted.artist.split(',')[0].trim()
  const core = cleanTitle(wanted.title)
  const seconds = wanted.duration > 0 ? String(Math.round(wanted.duration)) : null
  const settled = await Promise.allSettled([
    lrclibJson<LrclibRecord>('get', { track_name: wanted.title, artist_name: primaryArtist, ...(wanted.album ? { album_name: wanted.album } : {}), ...(seconds ? { duration: seconds } : {}) }),
    lrclibJson<LrclibRecord[]>('search', { track_name: core, artist_name: primaryArtist }),
    lrclibJson<LrclibRecord[]>('search', { q: `${core} ${primaryArtist}` }),
  ])
  if (settled.every((r) => r.status === 'rejected')) throw new Error('LRCLIB unreachable') // an outage is not "no lyrics"
  const records: LrclibRecord[] = []
  for (const r of settled) {
    if (r.status !== 'fulfilled' || !r.value) continue
    records.push(...(Array.isArray(r.value) ? r.value : [r.value]))
  }
  const candidates = records.filter((r) => r?.syncedLyrics || r?.plainLyrics).map(toCandidate)
  // Timed lyrics are only worth preferring when a timed record really is this recording
  const best = pickLyricsMatch(wanted, candidates.filter((c) => c.record.syncedLyrics), { expected }) ?? pickLyricsMatch(wanted, candidates, { expected })
  if (!best) return null
  const { syncedLyrics, plainLyrics } = best.record
  if (syncedLyrics) {
    const lines = parseLrc(syncedLyrics)
    if (lines.length) return { synced: true, lines, source: 'LRCLIB' }
  }
  if (plainLyrics) return { synced: false, lines: plainLyrics.split('\n').map((text) => ({ time: 0, text })), source: 'LRCLIB' }
  return null
}

/** YouTube Music's own lyrics for this exact video: untimed, but certainly the right recording. */
async function fromYouTubeMusic(videoId: string): Promise<Lyrics | null> {
  const yt = await getClient()
  const res = await yt.music.getLyrics(videoId)
  const plain = res?.description?.text
  if (!plain) return null
  return { synced: false, lines: plain.split('\n').map((text) => ({ time: 0, text })), source: 'YouTube Music' }
}

/**
 * Timed lyrics when a verified match exists, otherwise YouTube Music's plain lyrics for the video itself. Lyrics from
 * a different version of the song are never returned. YouTube Music's text for this video also tells which language
 * the recording is in, which is how a Telugu dub avoids the Tamil original's lyrics.
 */
export async function lyricsFor(videoId: string, wanted: WantedTrack): Promise<Lyrics | null> {
  let own: Lyrics | null = null
  try {
    own = await fromYouTubeMusic(videoId)
  } catch {
    // Without YouTube Music's text we simply have less to verify against
  }
  const expected = expectedScript(wanted.title, own ? own.lines.map((l) => l.text).join('\n') : null)
  try {
    const timed = await fromLrclib(wanted, expected)
    if (timed) return timed
  } catch {
    // LRCLIB is down or rate-limited: fall back to the video's own lyrics below
  }
  return own
}

export type { Shelf }
