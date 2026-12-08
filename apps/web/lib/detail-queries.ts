import type { Album, Song } from '@/types/music'
import { fetchJson } from './fetch-json'
import { videoIdUrl } from './api-urls'

const FIVE_MINUTES = 5 * 60 * 1000

/** Shared by the album page and AlbumCard's play button so they reuse one cache entry. */
export function albumQuery(id: string) {
  return {
    queryKey: ['album', id] as const,
    queryFn: () => fetchJson<{ album?: Album | null; songs: Song[] }>(`/api/search?albumId=${encodeURIComponent(id)}`),
    staleTime: FIVE_MINUTES,
  }
}

/** Shared by the public playlist page and PlaylistCard's play button. */
export function publicPlaylistQuery(id: string) {
  return {
    queryKey: ['public-playlist', id] as const,
    queryFn: () => fetchJson<{ songs: Song[] }>(`/api/search?playlistId=${encodeURIComponent(id)}`),
    staleTime: FIVE_MINUTES,
  }
}

/**
 * Shared by the expanded player and the watch page. Cached for a day, but only successful lookups
 * are kept: an upstream failure rejects (and retries) instead of looking like "no video".
 */
export function videoIdQuery(song: Pick<Song, 'id' | 'title' | 'artist'> | null) {
  return {
    queryKey: ['video-id', song?.id] as const,
    queryFn: () => (song ? fetchJson<{ videoId: string | null }>(videoIdUrl(song)) : Promise.resolve({ videoId: null })),
    enabled: !!song,
    staleTime: 24 * 60 * 60 * 1000,
  }
}
