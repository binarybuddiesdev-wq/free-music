'use client'
import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export interface LastfmAccount { key: string; secret: string; session: string; user: string }

interface ScrobbleState {
  listenbrainzToken: string
  listenbrainzUser: string
  lastfm: LastfmAccount | null
  /** Listens that could not be sent (offline, service down), retried later. */
  pending: PendingListen[]
  setListenbrainz: (token: string, user: string) => void
  setLastfm: (account: LastfmAccount | null) => void
  setPending: (pending: PendingListen[]) => void
}

export interface PendingListen {
  service: 'listenbrainz' | 'lastfm'
  artist: string
  title: string
  album: string
  duration: number
  listenedAt: number
}

const str = (v: unknown, max = 300): string => (typeof v === 'string' ? v.slice(0, max) : '')

/** Account tokens stay on this device only. They are never included in library backups. */
export const useScrobble = create<ScrobbleState>()(
  persist(
    (set) => ({
      listenbrainzToken: '',
      listenbrainzUser: '',
      lastfm: null,
      pending: [],
      setListenbrainz: (listenbrainzToken, listenbrainzUser) => set({ listenbrainzToken, listenbrainzUser }),
      setLastfm: (lastfm) => set({ lastfm }),
      setPending: (pending) => set({ pending: pending.slice(-100) }),
    }),
    {
      name: 'pulse-scrobble',
      version: 1,
      skipHydration: true,
      merge: (persisted, current) => {
        const p = (persisted && typeof persisted === 'object' ? persisted : {}) as Record<string, unknown>
        const l = p.lastfm && typeof p.lastfm === 'object' ? (p.lastfm as Record<string, unknown>) : null
        const lastfm = l && str(l.session) && str(l.key) && str(l.secret) ? { key: str(l.key), secret: str(l.secret), session: str(l.session), user: str(l.user) } : null
        const pending = Array.isArray(p.pending)
          ? (p.pending as Record<string, unknown>[]).filter((x) => x && (x.service === 'listenbrainz' || x.service === 'lastfm') && str(x.title) && typeof x.listenedAt === 'number').map((x) => ({ service: x.service as PendingListen['service'], artist: str(x.artist), title: str(x.title), album: str(x.album), duration: Number(x.duration) || 0, listenedAt: x.listenedAt as number }))
          : []
        return { ...current, listenbrainzToken: str(p.listenbrainzToken, 100), listenbrainzUser: str(p.listenbrainzUser, 100), lastfm, pending: pending.slice(-100) }
      },
    },
  ),
)
