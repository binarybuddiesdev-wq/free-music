/**
 * Volume multiplier (0..1) for the last seconds of a sleep timer, so playback fades out instead of
 * cutting off.
 *
 * Pure module: no imports (unit-tested with node --test).
 */
export const SLEEP_FADE_MS = 15_000

export function sleepFadeLevel(endMs: number | null, now: number, fadeMs = SLEEP_FADE_MS): number {
  if (endMs === null || endMs <= 0 || fadeMs <= 0) return 1
  const remaining = endMs - now
  if (remaining >= fadeMs) return 1
  if (remaining <= 0) return 0
  return remaining / fadeMs
}
