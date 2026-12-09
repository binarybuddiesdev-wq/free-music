/**
 * Windowing math for long fixed-height lists: only the rows near the viewport are rendered, so a list
 * of 100 or 100,000 songs costs the same DOM, layout and memory. Pure module: no imports.
 */
export interface WindowInput {
  /** Pixels between the top of the list and the top of the viewport (negative while the list is still below the fold). */
  scrollTop: number
  /** Visible height in pixels. */
  viewport: number
  itemHeight: number
  count: number
  /** Extra rows rendered above and below so fast scrolling never shows a gap. */
  overscan?: number
}

export interface WindowRange {
  /** First rendered index (inclusive). */
  start: number
  /** Last rendered index (exclusive). */
  end: number
  /** Height of the spacer above the rendered rows. */
  before: number
  /** Height of the spacer below the rendered rows. */
  after: number
  /** Total list height. */
  total: number
}

export function computeWindow({ scrollTop, viewport, itemHeight, count, overscan = 6 }: WindowInput): WindowRange {
  const n = Math.max(0, Math.floor(count))
  const h = Math.max(1, itemHeight)
  const total = n * h
  if (n === 0) return { start: 0, end: 0, before: 0, after: 0, total: 0 }
  const top = Math.max(0, scrollTop)
  const bottom = Math.max(0, scrollTop + Math.max(0, viewport))
  // Entirely above or below the list: render a single row so the spacers still add up
  const first = Math.min(n - 1, Math.floor(top / h))
  const last = Math.min(n, Math.ceil(bottom / h))
  const start = Math.max(0, first - overscan)
  const end = Math.min(n, Math.max(start + 1, last + overscan))
  return { start, end, before: start * h, after: (n - end) * h, total }
}
