export interface Rgb { r: number; g: number; b: number }

const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v))

export function rgbToHsl({ r, g, b }: Rgb): { h: number; s: number; l: number } {
  const R = r / 255, G = g / 255, B = b / 255
  const max = Math.max(R, G, B), min = Math.min(R, G, B)
  const l = (max + min) / 2
  const d = max - min
  if (d === 0) return { h: 0, s: 0, l }
  const s = d / (1 - Math.abs(2 * l - 1))
  const h = max === R ? ((G - B) / d + (G < B ? 6 : 0)) : max === G ? (B - R) / d + 2 : (R - G) / d + 4
  return { h: h * 60, s, l }
}

/**
 * The colour that best represents an image: pixels are grouped into coarse colour buckets and each bucket scores by
 * how many pixels it holds, weighted towards saturated, mid-light colours (greys, near-black and near-white make poor
 * accents). Returns null for fully transparent or unusable data. `data` is RGBA as from canvas getImageData.
 */
export function dominantColor(data: ArrayLike<number>): Rgb | null {
  const buckets = new Map<number, { n: number; r: number; g: number; b: number }>()
  for (let i = 0; i + 3 < data.length; i += 4) {
    if (data[i + 3] < 200) continue
    const r = data[i], g = data[i + 1], b = data[i + 2]
    const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4)
    const bucket = buckets.get(key)
    if (bucket) { bucket.n++; bucket.r += r; bucket.g += g; bucket.b += b } else buckets.set(key, { n: 1, r, g, b })
  }
  let best: Rgb | null = null
  let bestScore = 0
  for (const { n, r, g, b } of buckets.values()) {
    const color = { r: Math.round(r / n), g: Math.round(g / n), b: Math.round(b / n) }
    const { s, l } = rgbToHsl(color)
    const lightness = 1 - Math.abs(l - 0.5) * 1.6
    const score = n * (0.15 + s) * Math.max(0.05, lightness)
    if (score > bestScore) { bestScore = score; best = color }
  }
  return best
}

/** The colour pulled into a range that stays readable behind white text and as an accent on dark. */
export function tuneForDark(color: Rgb): Rgb {
  const { h, s, l } = rgbToHsl(color)
  return hslToRgb(h, clamp(s, 0.35, 0.85), clamp(l, 0.32, 0.55))
}

function hslToRgb(h: number, s: number, l: number): Rgb {
  const k = (n: number): number => (n + h / 30) % 12
  const a = s * Math.min(l, 1 - l)
  const f = (n: number): number => Math.round(255 * (l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)))))
  return { r: f(0), g: f(8), b: f(4) }
}

export const toCss = ({ r, g, b }: Rgb): string => `${r} ${g} ${b}`
