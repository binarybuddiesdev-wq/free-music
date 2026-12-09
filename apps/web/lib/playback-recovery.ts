/**
 * What to do when the audio element reports an error. Skipping is the last resort: a dropped
 * connection must not burn through the queue, and a flaky one deserves a retry at the same position.
 *
 * Pure module: no imports (unit-tested with node --test).
 */
export type ErrorAction = 'retry' | 'wait-online' | 'skip'

/** `MediaError.code` values */
export const MEDIA_ERR_NETWORK = 2

export interface ErrorContext {
  /** `navigator.onLine` */
  online: boolean
  /** `MediaError.code`, or 0 when unknown */
  code: number
  /** Retries already spent on this track */
  retries: number
  maxRetries?: number
}

export function decidePlaybackError({ online, code, retries, maxRetries = 1 }: ErrorContext): ErrorAction {
  if (!online) return 'wait-online'
  if (code === MEDIA_ERR_NETWORK && retries < maxRetries) return 'retry'
  return 'skip'
}
