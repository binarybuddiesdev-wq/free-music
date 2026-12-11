'use client'
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { clampOffset } from '@/lib/lyrics-offset'

const MAX_TRACKS = 500

interface OffsetState {
  /** Seconds to add to the playback position when picking the line, per video id. */
  offsets: Record<string, number>
  set: (id: string, seconds: number) => void
}

export const useLyricsOffset = create<OffsetState>()(
  persist(
    (set) => ({
      offsets: {},
      set: (id, seconds) =>
        set((s) => {
          const next = { ...s.offsets }
          const value = clampOffset(seconds)
          if (value === 0) delete next[id]
          else next[id] = value
          // keep storage bounded: oldest entries go first
          const keys = Object.keys(next)
          for (const k of keys.slice(0, Math.max(0, keys.length - MAX_TRACKS))) delete next[k]
          return { offsets: next }
        }),
    }),
    {
      name: 'pulse-lyrics-offset',
      version: 1,
      skipHydration: true,
      merge: (persisted, current) => {
        const raw = (persisted as { offsets?: unknown } | null)?.offsets
        const offsets: Record<string, number> = {}
        if (raw && typeof raw === 'object') for (const [k, v] of Object.entries(raw)) if (typeof v === 'number') offsets[k] = clampOffset(v)
        return { ...current, offsets }
      },
    },
  ),
)
