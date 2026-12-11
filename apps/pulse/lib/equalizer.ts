/** Ten-band graphic equalizer definitions. Pure data and helpers, no Web Audio objects. */

export const EQ_FREQUENCIES = [31, 62, 125, 250, 500, 1000, 2000, 4000, 8000, 16000] as const
export const EQ_BAND_COUNT = EQ_FREQUENCIES.length
export const EQ_MAX_DB = 12

export type EqGains = number[]

export const EQ_PRESETS: Record<string, EqGains> = {
  Flat: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  'Bass boost': [6, 5, 4, 2, 0, 0, 0, 0, 0, 0],
  'Treble boost': [0, 0, 0, 0, 0, 1, 3, 5, 6, 6],
  Vocal: [-2, -2, -1, 1, 3, 4, 3, 1, 0, -1],
  Rock: [4, 3, 2, 0, -1, -1, 1, 3, 4, 4],
  Pop: [-1, 1, 3, 4, 3, 0, -1, -1, 1, 2],
  Electronic: [5, 4, 1, 0, -2, 2, 1, 2, 4, 5],
  Acoustic: [3, 3, 2, 1, 2, 2, 3, 3, 2, 1],
}

export const clampGain = (db: number): number => (Number.isFinite(db) ? Math.max(-EQ_MAX_DB, Math.min(EQ_MAX_DB, db)) : 0)

/** Bands from untrusted input (persisted settings, an imported backup): always exactly ten finite, clamped numbers. */
export function normalizeGains(input: unknown): EqGains {
  const list = Array.isArray(input) ? input : []
  return Array.from({ length: EQ_BAND_COUNT }, (_, i) => clampGain(Number(list[i])))
}

/** Name of the preset these gains match, or null for a custom curve. */
export function matchingPreset(gains: EqGains): string | null {
  const g = normalizeGains(gains)
  return Object.keys(EQ_PRESETS).find((name) => EQ_PRESETS[name].every((v, i) => v === g[i])) ?? null
}

export const frequencyLabel = (hz: number): string => (hz >= 1000 ? `${hz / 1000}k` : String(hz))
