/**
 * Dynamics settings for the "normalize volume" option: a gentle compressor plus make-up gain evens
 * out loud and quiet tracks. With the option off the compressor is neutral (ratio 1, threshold 0 dB),
 * so the audio graph can stay the same shape and the sound is unchanged.
 *
 * Pure module: no imports (unit-tested with node --test).
 */
export interface CompressorSettings {
  threshold: number
  knee: number
  ratio: number
  attack: number
  release: number
  /** Linear gain applied after the compressor to restore the level it removes */
  makeup: number
}

export const NEUTRAL_COMPRESSOR: CompressorSettings = { threshold: 0, knee: 0, ratio: 1, attack: 0.003, release: 0.25, makeup: 1 }
export const NORMALIZE_COMPRESSOR: CompressorSettings = { threshold: -26, knee: 30, ratio: 4, attack: 0.005, release: 0.25, makeup: 1.6 }

export function compressorSettings(normalize: boolean): CompressorSettings {
  return normalize ? NORMALIZE_COMPRESSOR : NEUTRAL_COMPRESSOR
}

/** Web Audio limits for DynamicsCompressorNode parameters; a setting outside them throws or is clamped. */
export function isValidCompressor(s: CompressorSettings): boolean {
  return s.threshold >= -100 && s.threshold <= 0 && s.knee >= 0 && s.knee <= 40 && s.ratio >= 1 && s.ratio <= 20 && s.attack >= 0 && s.attack <= 1 && s.release >= 0 && s.release <= 1 && s.makeup > 0 && s.makeup <= 4
}
