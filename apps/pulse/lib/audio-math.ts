/**
 * Pure audio maths shared by the engine and its tests: crossfade curves, when a fade should begin, and the gain that
 * evens out loudness between tracks. No browser or React imports.
 */

export const MAX_CROSSFADE_SECONDS = 12

/** Gain curves for a fade of `steps` samples. Equal-power keeps perceived loudness steady while two tracks overlap. */
export function equalPowerCurves(steps = 64): { fadeIn: Float32Array; fadeOut: Float32Array } {
  const fadeIn = new Float32Array(steps)
  const fadeOut = new Float32Array(steps)
  for (let i = 0; i < steps; i++) {
    const t = i / (steps - 1)
    fadeIn[i] = Math.sin(t * Math.PI / 2)
    fadeOut[i] = Math.cos(t * Math.PI / 2)
  }
  return { fadeIn, fadeOut }
}

/**
 * How long a crossfade out of a track may run. Never more than a third of the track, so a short song is not mostly
 * overlap, and never negative.
 */
export function effectiveFadeSeconds(requested: number, trackDuration: number): number {
  if (!Number.isFinite(requested) || requested <= 0) return 0
  const cap = Number.isFinite(trackDuration) && trackDuration > 0 ? trackDuration / 3 : requested
  return Math.max(0, Math.min(requested, MAX_CROSSFADE_SECONDS, cap))
}

interface FadeInput {
  currentTime: number
  duration: number
  /** Crossfade length the user chose, in seconds (0 = off). */
  fadeSeconds: number
  playbackRate: number
  hasNext: boolean
  /** Repeat-one and "stop after this track" must end the track normally instead of blending into another. */
  endsNormally: boolean
}

/** True once the playing track is close enough to its end that the next one should start blending in. */
export function shouldStartCrossfade(input: FadeInput): boolean {
  const { currentTime, duration, playbackRate, hasNext, endsNormally } = input
  if (!hasNext || endsNormally || !Number.isFinite(duration) || duration <= 0) return false
  const fade = effectiveFadeSeconds(input.fadeSeconds, duration)
  if (fade === 0) return false
  // Remaining wall-clock time, so a faster playback speed starts the fade proportionally earlier
  const remaining = (duration - currentTime) / Math.max(playbackRate, 0.25)
  return remaining <= fade
}

/**
 * Linear gain that brings a track to the reference loudness. YouTube reports how far above the reference a track
 * is (`loudnessDb`); only loud tracks are turned down, quiet ones are left alone so nothing clips.
 */
export function normalizationGain(loudnessDb: number | null | undefined): number {
  if (typeof loudnessDb !== 'number' || !Number.isFinite(loudnessDb) || loudnessDb <= 0) return 1
  return Math.max(0.25, Math.pow(10, -loudnessDb / 20))
}
