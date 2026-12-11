/**
 * Keeping a silent video in step with the audio that is the real clock. Small drift is corrected by nudging the
 * video's playback rate (invisible), large drift by seeking (a visible jump, so it is rationed).
 */

/** Past this much drift the picture jumps to the audio instead of being nudged. */
export const SEEK_DRIFT_SECONDS = 0.45
/** Below this the picture is considered in sync and plays at exactly the audio's speed. */
export const IGNORE_DRIFT_SECONDS = 0.025
/** The most a rate nudge may deviate from the audio's speed (6%). */
export const MAX_RATE_NUDGE = 0.06
/** After a seek, wait this long before judging again: the picture needs time to land. */
export const SEEK_COOLDOWN_MS = 1500

export interface SyncPlan {
  seek: boolean
  rate: number
}

/**
 * `drift` is video time minus audio time in seconds (positive: the picture is ahead). Returns whether to seek and the
 * playback rate the video should use. `speed` is the audio's own playback rate.
 */
export function syncPlan(drift: number, speed: number, canSeek: boolean): SyncPlan {
  const abs = Math.abs(drift)
  if (abs > SEEK_DRIFT_SECONDS && canSeek) return { seek: true, rate: speed }
  if (abs < IGNORE_DRIFT_SECONDS) return { seek: false, rate: speed }
  const nudge = Math.max(-MAX_RATE_NUDGE, Math.min(MAX_RATE_NUDGE, drift * 0.15))
  return { seek: false, rate: speed * (1 - nudge) }
}
