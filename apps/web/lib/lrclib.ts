import { parseLrc } from './utils'
import { buildLyricsAttempts, pickLyrics, type LrcLibResponse, type LyricsResult } from './lyrics-sync'

const BASE = 'https://lrclib.net/api'

/** Resolves `null` only for a genuine 404; any other failure throws so it is not mistaken for "no lyrics". */
async function fetchLyrics(query: string): Promise<LrcLibResponse | null> {
  const res = await fetch(`${BASE}/get?${query}`, {
    next: { revalidate: 86400 },
    signal: AbortSignal.timeout(6000),
  })
  if (res.status === 404) return null
  if (!res.ok) throw new Error(`LRCLIB responded with HTTP ${res.status}`)
  return (await res.json()) as LrcLibResponse
}

/**
 * All attempts run in parallel (worst case ~6 s instead of ~18 s); priority order decides the winner.
 * Throws only when every attempt failed; a mix of misses and failures still returns what was found.
 */
export async function getLyrics(title: string, artist: string, duration?: number): Promise<LyricsResult | null> {
  const settled = await Promise.allSettled(buildLyricsAttempts(title, artist, duration).map(fetchLyrics))
  const results = settled.map((r) => (r.status === 'fulfilled' ? r.value : null))
  const picked = pickLyrics(results, parseLrc)
  if (!picked) {
    const failures = settled.filter((r): r is PromiseRejectedResult => r.status === 'rejected')
    if (failures.length === settled.length && failures.length > 0) throw failures[0].reason
  }
  return picked
}
