import 'server-only'
import { Innertube } from 'youtubei.js'
import type { Lyrics, Shelf, Track } from './types'
import type { Card } from './ytm-types'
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
/** Stream lookups need a session YouTube issued itself: visionOS requests from a locally generated one get no audio. */
function getStreamClient(): Promise<Innertube> {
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
  }
}

export async function searchTracks(query: string): Promise<Track[]> {
  const yt = await getClient()
  const res = await yt.music.search(query, { type: 'song' })
  const items = (res.songs?.contents ?? res.contents?.[0]?.contents ?? []) as unknown as RawItem[]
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

interface ResolvedStream { url: string; mime: string; expiresAt: number }
const streamCache = new Map<string, ResolvedStream>()
const inflight = new Map<string, Promise<ResolvedStream>>()
const MAX_CACHED = 200

/**
 * The visionOS InnerTube client returns plain, directly playable audio URLs that googlevideo serves in full at any
 * offset. Measured: the iOS and Android VR clients are cut off after about 1 MiB, and the web clients return no
 * URLs without proof-of-origin tokens. Concurrent requests for one id share a single lookup.
 */
export async function resolveStream(videoId: string, { fresh = false } = {}): Promise<ResolvedStream> {
  const hit = streamCache.get(videoId)
  if (!fresh && hit && hit.expiresAt > Date.now()) return hit
  const pending = inflight.get(videoId)
  if (pending && !fresh) return pending

  const job = (async () => {
    const yt = await getStreamClient()
    const info = await yt.getBasicInfo(videoId, { client: 'VISIONOS' })
    const format = info.chooseFormat({ type: 'audio', quality: 'best' })
    const url = await format.decipher(yt.session.player)
    if (!url || !isMediaHost(url)) throw new Error('No playable audio stream for this video')
    const resolved = { url, mime: format.mime_type.split(';')[0] || 'audio/mp4', expiresAt: Date.now() + secondsUntilExpiry(url) * 1000 }
    if (streamCache.size >= MAX_CACHED) streamCache.delete(streamCache.keys().next().value as string)
    streamCache.set(videoId, resolved)
    return resolved
  })().finally(() => inflight.delete(videoId))
  inflight.set(videoId, job)
  return job
}

export function forgetStream(videoId: string): void {
  streamCache.delete(videoId)
}

// ── Lyrics ─────────────────────────────────────────────────────────────────

async function fromLrclib(title: string, artist: string, duration: number): Promise<Lyrics | null> {
  const params = new URLSearchParams({ track_name: title, artist_name: artist })
  if (duration > 0) params.set('duration', String(Math.round(duration)))
  const get = await fetch(`https://lrclib.net/api/get?${params}`, { signal: AbortSignal.timeout(6000) })
  type LrclibHit = { syncedLyrics?: string | null; plainLyrics?: string | null }
  let hit: LrclibHit | null = get.ok ? ((await get.json()) as LrclibHit) : null
  if (!hit) {
    const search = await fetch(`https://lrclib.net/api/search?${new URLSearchParams({ q: `${title} ${artist}` })}`, { signal: AbortSignal.timeout(6000) })
    const list: LrclibHit[] = search.ok ? ((await search.json()) as LrclibHit[]) : []
    hit = list.find((r) => r?.syncedLyrics) ?? list[0] ?? null
  }
  if (!hit) return null
  if (hit.syncedLyrics) {
    const lines = parseLrc(hit.syncedLyrics)
    if (lines.length) return { synced: true, lines, source: 'LRCLIB' }
  }
  if (hit.plainLyrics) return { synced: false, lines: hit.plainLyrics.split('\n').map((text) => ({ time: 0, text })), source: 'LRCLIB' }
  return null
}

async function fromYouTubeMusic(videoId: string): Promise<Lyrics | null> {
  const yt = await getClient()
  const res = await yt.music.getLyrics(videoId)
  const plain = res?.description?.text
  if (!plain) return null
  return { synced: false, lines: plain.split('\n').map((text) => ({ time: 0, text })), source: 'YouTube Music' }
}

/** Synced lyrics first (LRCLIB), then YouTube Music's own plain text. A provider failing never hides the next one. */
export async function lyricsFor(videoId: string, title: string, artist: string, duration: number): Promise<Lyrics | null> {
  const primary = artist.split(',')[0].trim()
  const attempts: (() => Promise<Lyrics | null>)[] = [
    () => fromLrclib(cleanTitle(title), primary, duration),
    () => fromLrclib(title, artist, duration),
    () => fromYouTubeMusic(videoId),
  ]
  for (const attempt of attempts) {
    try {
      const found = await attempt()
      if (found) return found
    } catch {
      // This provider is down or rate-limited; the next one may still answer
    }
  }
  return null
}

export type { Shelf }
