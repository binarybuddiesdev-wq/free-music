'use client'
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { LibraryData } from '@/lib/library-backup'
import { addUnique, cleanName, move, pushSearch, removeAt, uniqueName, type Playlist } from '@/lib/playlists'
import { sanitizeTrack } from '@/lib/track'
import type { Track } from '@/lib/types'

const MAX_HISTORY = 200

interface LibraryState {
  liked: Record<string, Track>
  /** Most recently played first. */
  recent: Track[]
  playlists: Playlist[]
  searches: string[]
  addSearch: (query: string) => void
  clearSearches: () => void
  toggleLike: (track: Track) => void
  remember: (track: Track) => void
  clearRecent: () => void
  createPlaylist: (name: string, tracks?: Track[]) => string
  renamePlaylist: (id: string, name: string) => void
  deletePlaylist: (id: string) => void
  addToPlaylist: (id: string, tracks: Track[]) => number
  removeFromPlaylist: (id: string, index: number) => void
  moveInPlaylist: (id: string, from: number, to: number) => void
  /** Replaces the library with already-validated backup data (see parseBackup). */
  replaceAll: (data: Pick<LibraryData, 'liked' | 'recent' | 'playlists'>) => void
}

const newId = (): string => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`

const touch = (list: Playlist[], id: string, change: (p: Playlist) => Playlist): Playlist[] =>
  list.map((p) => (p.id === id ? { ...change(p), updatedAt: Date.now() } : p))

export const useLibrary = create<LibraryState>()(
  persist(
    (set, get) => ({
      liked: {},
      recent: [],
      playlists: [],
      searches: [],
      addSearch: (query) => set((s) => ({ searches: pushSearch(s.searches, query) })),
      clearSearches: () => set({ searches: [] }),
      toggleLike: (track) =>
        set((s) => {
          const liked = { ...s.liked }
          if (liked[track.id]) delete liked[track.id]
          else liked[track.id] = track
          return { liked }
        }),
      remember: (track) => set((s) => ({ recent: [track, ...s.recent.filter((t) => t.id !== track.id)].slice(0, MAX_HISTORY) })),
      clearRecent: () => set({ recent: [] }),
      createPlaylist: (name, tracks = []) => {
        const id = newId()
        const now = Date.now()
        set((s) => ({ playlists: [...s.playlists, { id, name: uniqueName(cleanName(name), s.playlists.map((p) => p.name)), tracks: addUnique([], tracks), createdAt: now, updatedAt: now }] }))
        return id
      },
      renamePlaylist: (id, name) => set((s) => ({ playlists: touch(s.playlists, id, (p) => ({ ...p, name: uniqueName(cleanName(name, p.name), s.playlists.filter((o) => o.id !== id).map((o) => o.name)) })) })),
      deletePlaylist: (id) => set((s) => ({ playlists: s.playlists.filter((p) => p.id !== id) })),
      addToPlaylist: (id, tracks) => {
        const before = get().playlists.find((p) => p.id === id)?.tracks.length ?? 0
        set((s) => ({ playlists: touch(s.playlists, id, (p) => ({ ...p, tracks: addUnique(p.tracks, tracks) })) }))
        return (get().playlists.find((p) => p.id === id)?.tracks.length ?? 0) - before
      },
      removeFromPlaylist: (id, index) => set((s) => ({ playlists: touch(s.playlists, id, (p) => ({ ...p, tracks: removeAt(p.tracks, index) })) })),
      moveInPlaylist: (id, from, to) => set((s) => ({ playlists: touch(s.playlists, id, (p) => ({ ...p, tracks: move(p.tracks, from, to) })) })),
      replaceAll: ({ liked, recent, playlists }) => set({ liked: Object.fromEntries(liked.map((t) => [t.id, t])), recent, playlists }),
    }),
    {
      name: 'pulse-library',
      version: 2,
      skipHydration: true,
      // Storage can hold anything (older versions, hand edits): rebuild it through the same validators as backups
      merge: (persisted, current) => {
        const p = (persisted && typeof persisted === 'object' ? persisted : {}) as Record<string, unknown>
        const tracks = (v: unknown): Track[] => (Array.isArray(v) ? v.map(sanitizeTrack).filter((t): t is Track => t !== null) : [])
        const liked = p.liked && typeof p.liked === 'object' ? tracks(Object.values(p.liked)) : []
        const playlists: Playlist[] = Array.isArray(p.playlists)
          ? (p.playlists as Partial<Playlist>[]).filter((x) => x && typeof x.id === 'string' && typeof x.name === 'string').map((x) => ({ id: x.id as string, name: cleanName(x.name as string), tracks: tracks(x.tracks), createdAt: Number(x.createdAt) || 0, updatedAt: Number(x.updatedAt) || 0 }))
          : []
        return { ...current, liked: Object.fromEntries(liked.map((t) => [t.id, t])), recent: tracks(p.recent).slice(0, MAX_HISTORY), playlists, searches: Array.isArray(p.searches) ? p.searches.filter((q): q is string => typeof q === 'string').slice(0, 12) : [] }
      },
    },
  ),
)

export const selectPlaylist = (id: string) => (s: LibraryState): Playlist | undefined => s.playlists.find((p) => p.id === id)
