/**
 * Classifies a finished touch/pointer gesture. Horizontal and vertical swipes must be clearly
 * dominant so a diagonal scroll or a sloppy tap never skips a track.
 *
 * Pure module: no imports (unit-tested with node --test).
 */
export type SwipeDirection = 'left' | 'right' | 'up' | 'down'

export interface SwipeInput {
  dx: number
  dy: number
  /** Gesture duration in ms */
  dt: number
}

export interface SwipeOptions {
  minDistance?: number
  maxDuration?: number
  /** How many times larger the main axis must be than the other one */
  dominance?: number
}

export function classifySwipe(
  { dx, dy, dt }: SwipeInput,
  { minDistance = 48, maxDuration = 700, dominance = 1.5 }: SwipeOptions = {}
): SwipeDirection | null {
  if (![dx, dy, dt].every(Number.isFinite) || dt < 0 || dt > maxDuration) return null
  const ax = Math.abs(dx)
  const ay = Math.abs(dy)
  if (ax >= minDistance && ax >= ay * dominance) return dx < 0 ? 'left' : 'right'
  if (ay >= minDistance && ay >= ax * dominance) return dy < 0 ? 'up' : 'down'
  return null
}
