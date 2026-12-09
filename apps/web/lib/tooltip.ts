/**
 * Tooltip text and placement. Pure module: no imports (unit-tested with node --test).
 */
export interface TipSource {
  tip?: string | null
  ariaLabel?: string | null
  title?: string | null
  /** Visible text of the control (a button that already shows its name needs no tooltip). */
  text?: string | null
}

/** The label to show, or null when the control already says it on screen. data-tip always wins. */
export function tooltipText({ tip, ariaLabel, title, text }: TipSource): string | null {
  const explicit = tip?.trim()
  if (explicit) return explicit
  const visible = (text ?? '').replace(/\s+/g, ' ').trim()
  const label = (ariaLabel ?? title ?? '').trim()
  if (!label) return null
  // Icon-only controls get a tooltip; a control with its own readable text does not repeat itself
  if (visible.length > 1) return null
  return label
}

/** "Next · Shift+N" shows the shortcut as a key cap. */
export function splitShortcut(text: string): { label: string; keys: string | null } {
  const i = text.lastIndexOf(' · ')
  if (i === -1) return { label: text, keys: null }
  return { label: text.slice(0, i), keys: text.slice(i + 3) }
}

export interface Box { x: number; y: number; width: number; height: number }

export interface Placement { left: number; top: number; side: 'top' | 'bottom' }

/** Centers the tip over (or under) the anchor, flips when it would leave the viewport and clamps horizontally. */
export function placeTooltip(anchor: Box, tip: { width: number; height: number }, viewport: { width: number; height: number }, gap = 8, margin = 8): Placement {
  const roomAbove = anchor.y - gap - tip.height >= margin
  const side: Placement['side'] = roomAbove ? 'top' : 'bottom'
  const top = side === 'top' ? anchor.y - gap - tip.height : anchor.y + anchor.height + gap
  let left = anchor.x + anchor.width / 2 - tip.width / 2
  left = Math.max(margin, Math.min(left, viewport.width - tip.width - margin))
  return { left: Math.round(left), top: Math.round(Math.max(margin, Math.min(top, viewport.height - tip.height - margin))), side }
}
