/**
 * Rules for persisting the TanStack Query cache between visits, so the home screen paints from the
 * last known data instantly and refreshes behind it. Only catalogue data is stored: lyrics, video
 * ids and typeahead are cheap to refetch and not worth the storage.
 *
 * Pure module: no imports (unit-tested with node --test).
 */
export const PERSIST_VERSION = 1
export const PERSIST_MAX_AGE_MS = 24 * 60 * 60 * 1000
export const PERSIST_KEY = 'free_music_query_cache'

const PERSISTED_ROOTS: readonly string[] = ['section', 'for-you', 'explore', 'album', 'artist', 'public-playlist']

export function shouldPersistQuery(queryKey: readonly unknown[], status: string): boolean {
  return status === 'success' && typeof queryKey[0] === 'string' && PERSISTED_ROOTS.includes(queryKey[0])
}

export interface PersistedEnvelope<T> {
  version: number
  savedAt: number
  state: T
}

export function wrapPersisted<T>(state: T, now: number): string {
  return JSON.stringify({ version: PERSIST_VERSION, savedAt: now, state } satisfies PersistedEnvelope<T>)
}

/** Returns the stored state when it is of this version and young enough, otherwise null. */
export function unwrapPersisted(raw: string | null, now: number, maxAgeMs = PERSIST_MAX_AGE_MS): unknown | null {
  if (!raw) return null
  try {
    const value: unknown = JSON.parse(raw)
    if (typeof value !== 'object' || value === null) return null
    const { version, savedAt, state } = value as Record<string, unknown>
    if (version !== PERSIST_VERSION) return null
    if (typeof savedAt !== 'number' || !Number.isFinite(savedAt)) return null
    if (now - savedAt > maxAgeMs || savedAt > now + 60_000) return null
    if (typeof state !== 'object' || state === null) return null
    return state
  } catch {
    // Corrupt cache: start empty
    return null
  }
}
