/** Radio queue composition. Pure module: type-only imports (unit-tested with node --test). */
import type { Song } from '../types/music'

/** The seed song first, followed by recommendations without any copy of the seed. */
export function buildRadioQueue(seed: Song, recommendations: Song[]): Song[] {
  return [seed, ...recommendations.filter((song) => song.id !== seed.id)]
}
