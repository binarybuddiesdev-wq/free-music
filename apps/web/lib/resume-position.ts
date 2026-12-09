/**
 * Where playback stopped, so a reload continues the song instead of restarting it.
 * Stored apart from the player store: the position changes ~4x a second and must not rewrite the
 * whole persisted player state.
 *
 * Pure module: no imports (unit-tested with node --test).
 */
export const RESUME_KEY = 'ytm-resume'
export const RESUME_INTERVAL_MS = 5000
const MIN_RESUME_SECONDS = 3
const END_MARGIN_SECONDS = 5

export interface ResumeRecord {
  songId: string
  position: number
  savedAt: number
}

export function shouldSaveResume(lastSavedAt: number, now: number, intervalMs = RESUME_INTERVAL_MS): boolean {
  return now - lastSavedAt >= intervalMs
}

export function serializeResume(songId: string, position: number, now: number): string {
  return JSON.stringify({ songId, position, savedAt: now } satisfies ResumeRecord)
}

/** localStorage is user-editable: anything malformed is treated as "nothing saved". */
export function parseResume(raw: string | null): ResumeRecord | null {
  if (!raw) return null
  try {
    const value: unknown = JSON.parse(raw)
    if (typeof value !== 'object' || value === null) return null
    const { songId, position, savedAt } = value as Record<string, unknown>
    if (typeof songId !== 'string' || songId === '') return null
    if (typeof position !== 'number' || !Number.isFinite(position) || position < 0) return null
    if (typeof savedAt !== 'number' || !Number.isFinite(savedAt)) return null
    return { songId, position, savedAt }
  } catch {
    // Corrupt JSON: nothing to resume
    return null
  }
}

/** Position to restore for `songId` (0 = start over). A song that was nearly finished starts again. */
export function resumePositionFor(record: ResumeRecord | null, songId: string, duration?: number): number {
  if (!record || record.songId !== songId) return 0
  if (record.position < MIN_RESUME_SECONDS) return 0
  if (duration && duration > 0 && record.position > duration - END_MARGIN_SECONDS) return 0
  return record.position
}
