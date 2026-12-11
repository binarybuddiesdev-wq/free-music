'use client'
import { create } from 'zustand'
import { dayKey, emptyBucket, monthKey, record, sanitizeBucket, type Bucket } from '@/lib/listening-stats'
import type { Track } from '@/lib/types'

const PREFIX = 'pulse-stats:'
const FLUSH_MS = 30_000

interface StatsState {
  /** Bumped whenever the numbers change, so screens know to recompute. */
  revision: number
}

export const useStatsRevision = create<StatsState>()(() => ({ revision: 0 }))

const buckets = new Map<string, Bucket>()
let loaded = false
let dirty = new Set<string>()
let timer: number | null = null

function load(): void {
  if (loaded || typeof localStorage === 'undefined') return
  loaded = true
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i)
    if (!key?.startsWith(PREFIX)) continue
    try {
      const bucket = sanitizeBucket(JSON.parse(localStorage.getItem(key) ?? 'null'))
      if (bucket && key === PREFIX + bucket.month) buckets.set(bucket.month, bucket)
    } catch {
      // a damaged month is skipped; the others are unaffected
    }
  }
}

/** Writes changed months. Storage that is full or blocked only costs the newest seconds of history. */
export function flushStats(): void {
  for (const month of dirty) {
    const bucket = buckets.get(month)
    if (!bucket) continue
    try { localStorage.setItem(PREFIX + month, JSON.stringify(bucket)) } catch {
      // quota or private mode: keep counting in memory
    }
  }
  dirty = new Set()
  if (timer !== null) { window.clearTimeout(timer); timer = null }
}

export function recordListening(track: Track, ms: number, countsAsPlay: boolean, now = new Date()): void {
  load()
  const month = monthKey(now)
  const bucket = buckets.get(month) ?? emptyBucket(month)
  buckets.set(month, bucket)
  record(bucket, track, ms, countsAsPlay, now)
  dirty.add(month)
  timer ??= window.setTimeout(flushStats, FLUSH_MS)
  useStatsRevision.setState((s) => ({ revision: s.revision + 1 }))
}

/** All months, oldest first. Buckets are shared with the recorder; callers must not modify them. */
export function allBuckets(): Bucket[] {
  load()
  return [...buckets.values()].sort((a, b) => a.month.localeCompare(b.month))
}

/** Replaces everything with already-validated months (backup restore). */
export function replaceStats(next: Bucket[]): void {
  load()
  for (const month of buckets.keys()) localStorage.removeItem(PREFIX + month)
  buckets.clear()
  dirty = new Set()
  for (const b of next) { buckets.set(b.month, b); dirty.add(b.month) }
  flushStats()
  useStatsRevision.setState((s) => ({ revision: s.revision + 1 }))
}

export function clearStats(): void { replaceStats([]) }

export const todayKey = (): string => dayKey(new Date())
