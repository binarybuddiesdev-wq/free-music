import { advancePlayTimer, newPlayTimer, sameSong, scrobbleThreshold, type PlayTimer } from '@/lib/scrobble-rules'
import { lastfmNowPlaying, lastfmScrobble, listenbrainzNowPlaying, listenbrainzScrobble, RejectedError, type ListenInfo } from '@/lib/scrobble-clients'
import { currentTrack, usePlayer } from '@/stores/player'
import { useScrobble, type PendingListen } from '@/stores/scrobble'

/**
 * Reports listening to ListenBrainz and Last.fm. A song counts once it has really been played for half its length (at
 * most four minutes); seeking does not earn credit. Failures that retrying can fix are queued and retried later.
 */
export class Scrobbler {
  private trackId: string | null = null
  private info: ListenInfo | null = null
  private startedAt = 0
  private timer: PlayTimer = newPlayTimer()
  private sent = false
  private unsubscribe: () => void
  private onOnline = () => { void this.flush() }

  constructor() {
    let last = usePlayer.getState()
    this.unsubscribe = usePlayer.subscribe((s) => {
      const before = last
      last = s
      const track = currentTrack(s)
      if (track?.id !== this.trackId) { this.begin(track, s.duration); return }
      if (s.progress !== before.progress || s.wantsPlay !== before.wantsPlay) this.tick(s.progress, s.wantsPlay && !s.loading, s.duration)
    })
    window.addEventListener('online', this.onOnline)
    void this.flush()
  }

  dispose(): void {
    this.unsubscribe()
    window.removeEventListener('online', this.onOnline)
  }

  private begin(track: ReturnType<typeof currentTrack>, duration: number): void {
    // Switching between a song and its video is the same listen, not a new one
    if (track && this.info && sameSong({ title: track.title, artist: track.artists }, { title: this.info.title, artist: this.info.artist })) {
      this.trackId = track.id
      return
    }
    this.trackId = track?.id ?? null
    this.timer = newPlayTimer()
    this.sent = false
    this.startedAt = Math.floor(Date.now() / 1000)
    this.info = track ? { artist: track.artists, title: track.title, album: track.album, duration: track.duration || duration } : null
    if (this.info) void this.nowPlaying(this.info)
  }

  private tick(position: number, playing: boolean, duration: number): void {
    if (!this.info || this.sent) return
    this.timer = advancePlayTimer(this.timer, position, playing)
    const threshold = scrobbleThreshold(this.info.duration || duration)
    if (threshold !== null && this.timer.played >= threshold) {
      this.sent = true
      void this.submit(this.info, this.startedAt)
    }
  }

  private async nowPlaying(info: ListenInfo): Promise<void> {
    const { listenbrainzToken, lastfm } = useScrobble.getState()
    // "Now playing" is best effort: a miss is simply not shown
    await Promise.allSettled([
      listenbrainzToken ? listenbrainzNowPlaying(listenbrainzToken, info) : Promise.resolve(),
      lastfm ? lastfmNowPlaying(lastfm.key, lastfm.secret, lastfm.session, info) : Promise.resolve(),
    ])
  }

  private async submit(info: ListenInfo, listenedAt: number): Promise<void> {
    const { listenbrainzToken, lastfm } = useScrobble.getState()
    const jobs: Array<PendingListen['service']> = []
    if (listenbrainzToken) jobs.push('listenbrainz')
    if (lastfm) jobs.push('lastfm')
    const failed: PendingListen[] = []
    await Promise.all(jobs.map(async (service) => {
      try { await this.send(service, info, listenedAt) } catch (err) {
        if (!(err instanceof RejectedError)) failed.push({ service, artist: info.artist, title: info.title, album: info.album, duration: info.duration, listenedAt })
      }
    }))
    if (failed.length) useScrobble.getState().setPending([...useScrobble.getState().pending, ...failed])
  }

  private async send(service: PendingListen['service'], info: ListenInfo, listenedAt: number): Promise<void> {
    const { listenbrainzToken, lastfm } = useScrobble.getState()
    if (service === 'listenbrainz' && listenbrainzToken) await listenbrainzScrobble(listenbrainzToken, info, listenedAt)
    else if (service === 'lastfm' && lastfm) await lastfmScrobble(lastfm.key, lastfm.secret, lastfm.session, info, listenedAt)
  }

  /** Retries queued listens; each one that goes through (or is refused for good) leaves the queue. */
  async flush(): Promise<void> {
    const queued = useScrobble.getState().pending
    if (queued.length === 0 || !navigator.onLine) return
    const keep: PendingListen[] = []
    for (const p of queued) {
      try { await this.send(p.service, { artist: p.artist, title: p.title, album: p.album, duration: p.duration }, p.listenedAt) } catch (err) {
        if (!(err instanceof RejectedError)) keep.push(p)
      }
    }
    // listens queued while this ran stay queued
    const added = useScrobble.getState().pending.filter((x) => !queued.includes(x))
    useScrobble.getState().setPending([...keep, ...added])
  }
}
