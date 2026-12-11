'use client'
import { create } from 'zustand'
import type { Track } from '@/lib/types'
import { appendUnique, nextIndex, previousAction, type RepeatMode } from '@/lib/queue'
import type { SleepTimer } from '@/lib/sleep'
import type { StreamInfo } from '@/lib/types'
import { indexAfterMove, move } from '@/lib/playlists'

interface PlayerState {
  queue: Track[]
  index: number
  /** What the user wants: the engine makes the <audio> element follow it. */
  wantsPlay: boolean
  loading: boolean
  error: string | null
  progress: number
  duration: number
  shuffle: boolean
  repeat: RepeatMode
  expanded: boolean
  queueOpen: boolean
  sleep: SleepTimer | null
  /** Codec, bitrate and loudness of the audio playing now (reported by the engine). */
  info: StreamInfo | null
  /** Bumped for every seek request so seeking to the same second twice still fires. */
  seekRequest: { time: number; n: number }

  play: (track: Track, queue?: Track[]) => void
  playQueue: (tracks: Track[], start?: number, shuffle?: boolean) => void
  toggle: () => void
  next: (manual?: boolean) => void
  prev: () => void
  seek: (time: number) => void
  enqueue: (track: Track) => void
  playNext: (track: Track) => void
  removeAt: (index: number) => void
  moveInQueue: (from: number, to: number) => void
  /** Drops everything after the playing track. */
  clearUpcoming: () => void
  jumpTo: (index: number) => void
  extend: (tracks: Track[]) => void
  toggleShuffle: () => void
  cycleRepeat: () => void
  setExpanded: (open: boolean) => void
  setQueueOpen: (open: boolean) => void
  /** Swaps the current track for its other version (song ↔ video), keeping the position. */
  switchVersion: (track: Track) => void
  setSleep: (timer: SleepTimer | null) => void
  setInfo: (info: StreamInfo | null) => void
  // Reported by the audio engine
  setProgress: (progress: number, duration?: number) => void
  setLoading: (loading: boolean) => void
  setPlaying: (playing: boolean) => void
  fail: (message: string) => void
}

let planned: { key: string; target: number } | null = null

/**
 * Index that Next would move to (-1 when the queue ends). The answer is remembered until the position changes, so a
 * shuffled queue goes to the very track the engine already preloaded rather than rolling the dice again.
 */
export function peekNext(s: Pick<PlayerState, 'queue' | 'index' | 'repeat' | 'shuffle'>, manual = false): number {
  const key = `${s.index}|${s.queue.length}|${s.repeat}|${s.shuffle}|${manual}`
  if (planned?.key === key) return planned.target
  const target = nextIndex({ length: s.queue.length, index: s.index, repeat: s.repeat, shuffle: s.shuffle }, Math.random, manual)
  planned = { key, target }
  return target
}

const shuffleList = <T,>(items: T[]): T[] => {
  const out = [...items]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

/** Starting the track that is already loaded produces no track change, so ask the engine to rewind it instead. */
const restartIfSame = (s: PlayerState, id: string | undefined): Partial<PlayerState> =>
  id !== undefined && s.queue[s.index]?.id === id ? { seekRequest: { time: 0, n: s.seekRequest.n + 1 } } : {}

export const usePlayer = create<PlayerState>((set, get) => ({
  queue: [],
  index: -1,
  wantsPlay: false,
  loading: false,
  error: null,
  progress: 0,
  duration: 0,
  shuffle: false,
  repeat: 'off',
  expanded: false,
  queueOpen: false,
  sleep: null,
  info: null,
  seekRequest: { time: 0, n: 0 },

  play: (track, queue) => {
    const list = queue && queue.some((t) => t.id === track.id) ? queue : [track]
    set((s) => ({ queue: list, index: list.findIndex((t) => t.id === track.id), wantsPlay: true, error: null, progress: 0, duration: track.duration, ...restartIfSame(s, track.id) }))
  },
  playQueue: (tracks, start = 0, shuffle = false) => {
    if (tracks.length === 0) return
    const list = shuffle ? shuffleList(tracks) : tracks
    const first = list[shuffle ? 0 : Math.min(start, list.length - 1)]
    set((s) => ({ queue: list, index: shuffle ? 0 : Math.min(start, list.length - 1), shuffle, wantsPlay: true, error: null, progress: 0, duration: first?.duration ?? 0, ...restartIfSame(s, first?.id) }))
  },
  toggle: () => set((s) => (s.index < 0 ? s : { wantsPlay: !s.wantsPlay })),
  next: (manual = false) => {
    const s = get()
    if (!manual && s.sleep?.mode === 'track') { set({ wantsPlay: false, sleep: null }); return } // "stop after this track"
    const target = peekNext(s, manual)
    if (target < 0) { set({ wantsPlay: false, progress: 0 }); return }
    if (target === s.index) { set({ seekRequest: { time: 0, n: s.seekRequest.n + 1 }, wantsPlay: true }); return } // Repeat One
    set({ index: target, wantsPlay: true, error: null, progress: 0, duration: s.queue[target]?.duration ?? 0 })
  },
  prev: () => {
    const s = get()
    const action = previousAction(s.index, s.queue.length, s.progress, s.repeat)
    if (action.type === 'restart') set({ seekRequest: { time: 0, n: s.seekRequest.n + 1 } })
    else set({ index: action.index, wantsPlay: true, error: null, progress: 0, duration: s.queue[action.index]?.duration ?? 0 })
  },
  seek: (time) => set((s) => ({ progress: time, seekRequest: { time, n: s.seekRequest.n + 1 } })),
  enqueue: (track) => set((s) => (s.queue.length === 0 ? { queue: [track], index: 0, wantsPlay: true } : { queue: appendUnique(s.queue, [track]) })),
  playNext: (track) =>
    set((s) => {
      if (s.queue.length === 0) return { queue: [track], index: 0, wantsPlay: true }
      const without = s.queue.filter((t, i) => t.id !== track.id || i === s.index)
      const at = without.findIndex((t) => t.id === s.queue[s.index]?.id)
      return { queue: [...without.slice(0, at + 1), track, ...without.slice(at + 1)], index: at }
    }),
  removeAt: (index) =>
    set((s) => {
      if (index === s.index || index < 0 || index >= s.queue.length) return s
      return { queue: s.queue.filter((_, i) => i !== index), index: index < s.index ? s.index - 1 : s.index }
    }),
  moveInQueue: (from, to) =>
    set((s) => (from < 0 || from >= s.queue.length || from === to ? s : { queue: move(s.queue, from, to), index: indexAfterMove(s.index, from, to, s.queue.length) })),
  clearUpcoming: () => set((s) => (s.index < 0 ? s : { queue: s.queue.slice(0, s.index + 1) })),
  jumpTo: (index) => set((s) => (index < 0 || index >= s.queue.length ? s : { index, wantsPlay: true, error: null, progress: 0, duration: s.queue[index].duration })),
  extend: (tracks) => set((s) => ({ queue: appendUnique(s.queue, tracks) })),
  toggleShuffle: () => set((s) => ({ shuffle: !s.shuffle })),
  cycleRepeat: () => set((s) => ({ repeat: s.repeat === 'off' ? 'all' : s.repeat === 'all' ? 'one' : 'off' })),
  setExpanded: (expanded) => set({ expanded }),
  setQueueOpen: (queueOpen) => set({ queueOpen }),
  switchVersion: (track) =>
    set((s) => {
      if (s.index < 0 || s.queue[s.index]?.id === track.id) return s
      const queue = [...s.queue]
      queue[s.index] = track
      return { queue, error: null, duration: track.duration || s.duration, seekRequest: { time: s.progress, n: s.seekRequest.n + 1 } }
    }),
  setSleep: (sleep) => set({ sleep }),
  setInfo: (info) => set({ info }),

  setProgress: (progress, duration) => set((s) => ({ progress, duration: duration && duration > 0 ? duration : s.duration })),
  setLoading: (loading) => set({ loading }),
  setPlaying: (playing) => set((s) => (s.wantsPlay === playing ? s : { wantsPlay: playing })),
  fail: (error) => set({ error, loading: false }),
}))

export const currentTrack = (s: PlayerState): Track | null => s.queue[s.index] ?? null
