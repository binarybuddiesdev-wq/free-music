/** Sleep timer state and its arithmetic. */

export type SleepTimer =
  | { mode: 'timer'; endsAt: number }
  | { mode: 'track' }

export const SLEEP_PRESET_MINUTES = [5, 10, 15, 30, 45, 60, 90] as const

/** Seconds the music takes to fade out before the timer pauses playback. */
export const SLEEP_FADE_SECONDS = 8

export const startSleepTimer = (minutes: number, now: number): SleepTimer => ({ mode: 'timer', endsAt: now + minutes * 60_000 })

/** Milliseconds until a timed sleep ends (never negative); null when the timer is not time-based. */
export function sleepRemainingMs(timer: SleepTimer | null, now: number): number | null {
  return timer?.mode === 'timer' ? Math.max(0, timer.endsAt - now) : null
}

/** "12:05" style countdown, or the h:mm:ss form past an hour. */
export function formatCountdown(ms: number): string {
  const total = Math.ceil(ms / 1000)
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  const two = (n: number) => String(n).padStart(2, '0')
  return h > 0 ? `${h}:${two(m)}:${two(s)}` : `${m}:${two(s)}`
}
