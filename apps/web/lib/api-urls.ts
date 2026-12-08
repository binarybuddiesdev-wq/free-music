/** Client-side URL builders for our own API routes. Pure module: type-only imports. */
import type { Song } from '../types/music'

type SearchKind = 'songs' | 'albums' | 'artists' | 'playlists'

export interface SearchUrlOptions {
  q: string
  lang: string
  type?: SearchKind
  page?: number
  /** Typeahead mode: one cheap upstream call, max 5 songs. */
  suggest?: boolean
}

/** Builds `/api/<route>?a=1&b=2` with every value percent-encoded (spaces as %20, not `+`). */
function apiUrl(route: string, params: Record<string, string | number | undefined>): string {
  const query = Object.entries(params)
    .filter((entry): entry is [string, string | number] => entry[1] !== undefined && entry[1] !== '')
    .map(([key, value]) => `${key}=${encodeURIComponent(String(value))}`)
    .join('&')
  return `/api/${route}?${query}`
}

export function searchUrl({ q, lang, type, page, suggest }: SearchUrlOptions): string {
  return apiUrl('search', { q, lang, type, page, suggest: suggest ? 1 : undefined })
}

export function recommendationsUrl(song: Pick<Song, 'id' | 'artist' | 'language'>): string {
  return apiUrl('search', { recommendSongId: song.id, artist: song.artist, lang: song.language || 'telugu' })
}

export function artistUrl(artistId: string): string {
  return apiUrl('search', { artistId })
}

export function lyricsUrl(song: Pick<Song, 'title' | 'artist' | 'duration'>): string {
  return apiUrl('lyrics', { title: song.title, artist: song.artist, duration: song.duration })
}

export function videoIdUrl(song: Pick<Song, 'title' | 'artist'>): string {
  return apiUrl('video-id', { title: song.title, artist: song.artist })
}
