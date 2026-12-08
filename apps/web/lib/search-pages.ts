/**
 * Merging of paged /api/search responses. Pure module: relative + type-only imports (node --test).
 */
import { dedupSongs } from './song-dedup.ts'
import type { Song, Album, Artist, SearchPlaylist } from '../types/music'

export interface SearchResponse {
  type?: string
  page?: number
  songs?: Song[]
  albums?: Album[]
  artists?: Artist[]
  playlists?: SearchPlaylist[]
  results?: unknown[]
}

export type SearchKind = 'songs' | 'albums' | 'artists' | 'playlists'
export type SearchItem = Song | Album | Artist | SearchPlaylist

/** The list a response carries for the requested tab (older responses only filled `results`). */
export function pageItems(page: SearchResponse, kind: SearchKind): SearchItem[] {
  return (page[kind] as SearchItem[] | undefined) ?? (page.results as SearchItem[] | undefined) ?? []
}

/**
 * Flattens every loaded page into one list without repeats. Songs go through recording-level
 * deduplication over the WHOLE list (a later page may carry the original release of an earlier
 * compilation copy); other kinds are unique by id.
 */
export function mergeSearchPages(pages: SearchResponse[], kind: SearchKind): SearchItem[] {
  const all = pages.flatMap((page) => pageItems(page, kind))
  if (kind === 'songs') return dedupSongs(all as Song[])
  const seen = new Set<string>()
  return all.filter((item) => {
    if (seen.has(item.id)) return false
    seen.add(item.id)
    return true
  })
}
