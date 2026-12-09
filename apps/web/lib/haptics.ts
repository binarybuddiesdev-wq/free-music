/**
 * Tiny haptic taps for primary actions (play/pause, like, skip) on devices that support vibration.
 * Silent no-op elsewhere (desktop, iOS Safari) and when the user prefers reduced motion.
 *
 * Pure module: environment is injected for testing (unit-tested with node --test).
 */
export type HapticKind = 'light' | 'medium' | 'success'

const PATTERNS: Record<HapticKind, number | number[]> = {
  light: 8,
  medium: 14,
  success: [10, 40, 10],
}

export interface HapticEnv {
  vibrate?: (pattern: number | number[]) => boolean
  prefersReducedMotion?: boolean
}

export function haptic(kind: HapticKind, env: HapticEnv): boolean {
  if (env.prefersReducedMotion || typeof env.vibrate !== 'function') return false
  try {
    return env.vibrate(PATTERNS[kind])
  } catch {
    // Some browsers throw when vibrate is called without a user gesture: haptics are optional
    return false
  }
}

/** Browser convenience wrapper. */
export function tap(kind: HapticKind = 'light'): void {
  if (typeof navigator === 'undefined') return
  haptic(kind, {
    vibrate: typeof navigator.vibrate === 'function' ? navigator.vibrate.bind(navigator) : undefined,
    prefersReducedMotion: typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches,
  })
}
