export const OFFSET_STEP = 0.25
export const MAX_OFFSET = 10

/** Snaps to the step and keeps within ±MAX_OFFSET seconds. */
export function clampOffset(seconds: number): number {
  if (!Number.isFinite(seconds)) return 0
  const snapped = Math.round(seconds / OFFSET_STEP) * OFFSET_STEP
  return Math.max(-MAX_OFFSET, Math.min(MAX_OFFSET, snapped)) + 0
}

/** "+0.5s", "-1.25s", "In sync". */
export function formatOffset(seconds: number): string {
  if (seconds === 0) return 'In sync'
  return `${seconds > 0 ? '+' : '−'}${Math.abs(seconds)}s`
}

/** How far a line is from the active one, capped, which drives the blur depth. */
export const lineDistance = (index: number, active: number, cap = 4): number => (active < 0 ? 0 : Math.min(cap, Math.abs(index - active)))
