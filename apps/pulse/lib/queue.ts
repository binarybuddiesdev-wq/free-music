export type RepeatMode = 'off' | 'all' | 'one'

interface Cursor { length: number; index: number; repeat: RepeatMode; shuffle: boolean }

/**
 * Index to play after the current one, or -1 when the queue is finished.
 * `random` returns [0,1) and is injected so shuffling is testable.
 * `manual` is true for a user pressing Next: Repeat-One then moves on instead of replaying the same track.
 */
export function nextIndex({ length, index, repeat, shuffle }: Cursor, random: () => number, manual = false): number {
  if (length === 0) return -1
  if (repeat === 'one' && !manual) return index
  if (shuffle && length > 1) {
    let pick = Math.floor(random() * (length - 1))
    if (pick >= index) pick += 1 // never the track that is already playing
    return pick
  }
  if (index + 1 < length) return index + 1
  return repeat === 'all' ? 0 : -1
}

/** Pressing Previous restarts the track unless it has only just begun. */
export function previousAction(index: number, length: number, progressSec: number, repeat: RepeatMode): { type: 'restart' } | { type: 'go'; index: number } {
  if (progressSec > 3 || length === 0) return { type: 'restart' }
  if (index > 0) return { type: 'go', index: index - 1 }
  return repeat === 'all' && length > 1 ? { type: 'go', index: length - 1 } : { type: 'restart' }
}

/** Inserts tracks that are not already queued, keeping order; returns the new queue. */
export function appendUnique<T extends { id: string }>(queue: T[], extra: T[]): T[] {
  const have = new Set(queue.map((t) => t.id))
  const fresh = extra.filter((t) => !have.has(t.id) && have.add(t.id))
  return fresh.length ? [...queue, ...fresh] : queue
}
