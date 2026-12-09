/**
 * Picks an accent colour from artwork pixels so the player can be tinted to match the song.
 * Greys, near-black and near-white pixels are ignored and saturated ones count more, so a mostly
 * white cover with a red logo yields red, not grey.
 *
 * Pure module: no imports (unit-tested with node --test).
 */
export interface Rgb {
  r: number
  g: number
  b: number
}

function saturationOf(r: number, g: number, b: number): number {
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  return max === 0 ? 0 : (max - min) / max
}

/** `data` is RGBA pixel data (e.g. from `ImageData`). Returns null when nothing usable is left. */
export function dominantColor(data: ArrayLike<number>): Rgb | null {
  let r = 0
  let g = 0
  let b = 0
  let weight = 0
  for (let i = 0; i + 3 < data.length; i += 4) {
    const pr = data[i]
    const pg = data[i + 1]
    const pb = data[i + 2]
    if (data[i + 3] < 128) continue
    const max = Math.max(pr, pg, pb)
    if (max < 30 || Math.min(pr, pg, pb) > 235) continue
    const sat = saturationOf(pr, pg, pb)
    if (sat < 0.12) continue
    const w = sat * sat
    r += pr * w
    g += pg * w
    b += pb * w
    weight += w
  }
  if (weight === 0) return null
  return { r: Math.round(r / weight), g: Math.round(g / weight), b: Math.round(b / weight) }
}

/** Relative luminance (0..1) per WCAG */
export function luminance({ r, g, b }: Rgb): number {
  const lin = (v: number) => {
    const c = v / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
}

/** Lightens a colour until it is readable on a dark surface (used for tinted text/controls). */
export function readableOnDark(color: Rgb, minLuminance = 0.25): Rgb {
  let c = color
  for (let i = 0; i < 12 && luminance(c) < minLuminance; i++) {
    c = { r: Math.round(c.r + (255 - c.r) * 0.15), g: Math.round(c.g + (255 - c.g) * 0.15), b: Math.round(c.b + (255 - c.b) * 0.15) }
  }
  return c
}

export function toRgbString({ r, g, b }: Rgb, alpha?: number): string {
  return alpha === undefined ? `rgb(${r}, ${g}, ${b})` : `rgba(${r}, ${g}, ${b}, ${alpha})`
}

/** Darkens a colour until it keeps contrast on a light surface (counterpart of `readableOnDark`). */
export function readableOnLight(color: Rgb, maxLuminance = 0.3): Rgb {
  let c = color
  for (let i = 0; i < 12 && luminance(c) > maxLuminance; i++) {
    c = { r: Math.round(c.r * 0.85), g: Math.round(c.g * 0.85), b: Math.round(c.b * 0.85) }
  }
  return c
}
