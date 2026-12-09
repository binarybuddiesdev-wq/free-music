/**
 * Downloads many songs for offline use with bounded concurrency, skipping ones already saved and
 * continuing past individual failures. Reports progress after each song and can be cancelled.
 *
 * Pure module: the storage calls are injected (unit-tested with node --test).
 */
export interface BatchSong {
  id: string
}

export interface BatchDeps<T extends BatchSong> {
  isDownloaded: (id: string) => Promise<boolean>
  download: (song: T) => Promise<void>
  onProgress?: (progress: BatchProgress) => void
  signal?: AbortSignal
  concurrency?: number
}

export interface BatchProgress {
  done: number
  total: number
  failed: number
  skipped: number
}

export async function downloadBatch<T extends BatchSong>(songs: readonly T[], deps: BatchDeps<T>): Promise<BatchProgress> {
  const { isDownloaded, download, onProgress, signal, concurrency = 3 } = deps
  // The same song listed twice must not be downloaded twice at once
  const unique = [...new Map(songs.map((s) => [s.id, s])).values()]
  const progress: BatchProgress = { done: 0, total: unique.length, failed: 0, skipped: 0 }
  let next = 0

  const worker = async () => {
    while (!signal?.aborted) {
      const index = next++
      if (index >= unique.length) return
      const song = unique[index]
      try {
        if (await isDownloaded(song.id)) progress.skipped++
        else await download(song)
      } catch {
        // One broken track must not stop the batch; it is counted and reported
        progress.failed++
      }
      progress.done++
      onProgress?.({ ...progress })
    }
  }

  await Promise.all(Array.from({ length: Math.max(1, Math.min(concurrency, unique.length)) }, worker))
  return progress
}

export function describeBatch({ done, total, failed, skipped }: BatchProgress): string {
  const saved = done - failed - skipped
  const parts = [`${saved} downloaded`]
  if (skipped > 0) parts.push(`${skipped} already saved`)
  if (failed > 0) parts.push(`${failed} failed`)
  return `${parts.join(', ')} (${done}/${total})`
}
