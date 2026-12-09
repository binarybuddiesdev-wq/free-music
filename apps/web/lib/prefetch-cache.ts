/**
 * One-slot cache for the next track's audio, so a track change starts from memory instead of waiting
 * for the network. The slot owns its object URL until `take` hands it to the caller; replaced and
 * cleared entries are revoked so memory never accumulates.
 *
 * Pure module: URL creation/revocation is injected (unit-tested with node --test).
 */
export interface PrefetchDeps {
  createUrl: (blob: Blob) => string
  revokeUrl: (url: string) => void
}

export class PrefetchSlot {
  private songId: string | null = null
  private url: string | null = null

  private readonly deps: PrefetchDeps

  constructor(deps: PrefetchDeps) {
    this.deps = deps
  }

  has(songId: string): boolean {
    return this.songId === songId && this.url !== null
  }

  put(songId: string, blob: Blob): void {
    this.clear()
    this.songId = songId
    this.url = this.deps.createUrl(blob)
  }

  /** Hands the URL over (the caller revokes it) and empties the slot. */
  take(songId: string): string | null {
    if (!this.has(songId)) return null
    const url = this.url
    this.songId = null
    this.url = null
    return url
  }

  clear(): void {
    if (this.url) this.deps.revokeUrl(this.url)
    this.songId = null
    this.url = null
  }
}
