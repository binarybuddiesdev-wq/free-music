'use client'
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { Track } from '@/lib/types'

const MAX_RECENT = 40

interface LibraryState {
  liked: Record<string, Track>
  recent: Track[]
  toggleLike: (track: Track) => void
  remember: (track: Track) => void
  clearRecent: () => void
}

export const useLibrary = create<LibraryState>()(
  persist(
    (set) => ({
      liked: {},
      recent: [],
      toggleLike: (track) =>
        set((s) => {
          const liked = { ...s.liked }
          if (liked[track.id]) delete liked[track.id]
          else liked[track.id] = track
          return { liked }
        }),
      remember: (track) => set((s) => ({ recent: [track, ...s.recent.filter((t) => t.id !== track.id)].slice(0, MAX_RECENT) })),
      clearRecent: () => set({ recent: [] }),
    }),
    { name: 'pulse-library', skipHydration: true },
  ),
)
