import { MAX_STEP_MS, playThresholdMs } from '@/lib/listening-stats'
import { sameSong } from '@/lib/scrobble-rules'
import { currentTrack, usePlayer } from '@/stores/player'
import { flushStats, recordListening } from '@/stores/stats'
import type { Track } from '@/lib/types'

/**
 * Turns playback into listening history. It adds the wall-clock time that passed while the position really advanced,
 * so pausing, buffering and seeking add nothing, and a long pause is never credited (one tick adds at most
 * MAX_STEP_MS). A play counts once, at half the song. The first moments of each track are not credited: that is
 * the honest way to be wrong, since the alternatives flatter the listener.
 */
export class ListeningRecorder {
  /** The track listening is filed under. Switching a song to its video keeps the first one. */
  private session: Track | null = null
  private lastPosition = 0
  private lastAt: number | null = null
  private playedMs = 0
  private counted = false
  private unsubscribe: () => void
  private onHide = () => { if (document.visibilityState === 'hidden') flushStats() }

  constructor() {
    let previous = usePlayer.getState()
    this.unsubscribe = usePlayer.subscribe((s) => {
      const before = previous
      previous = s
      const track = currentTrack(s)
      if (!track) { this.stop(); return }
      if (!this.session || !sameSession(this.session, track)) { this.begin(track, s.progress); return }
      if (!s.wantsPlay || s.loading) { this.lastAt = null; return }
      if (s.progress !== before.progress) this.tick(s.progress, s.duration || track.duration)
      else if (s.wantsPlay !== before.wantsPlay) { this.lastAt = performance.now(); this.lastPosition = s.progress }
    })
    document.addEventListener('visibilitychange', this.onHide)
    window.addEventListener('pagehide', flushStats)
  }

  dispose(): void {
    this.unsubscribe()
    document.removeEventListener('visibilitychange', this.onHide)
    window.removeEventListener('pagehide', flushStats)
    flushStats()
  }

  private begin(track: Track, position: number): void {
    this.session = track
    this.lastPosition = position
    this.lastAt = performance.now()
    this.playedMs = 0
    this.counted = false
  }

  private stop(): void {
    this.session = null
    this.lastAt = null
    flushStats()
  }

  private tick(position: number, durationSeconds: number): void {
    const now = performance.now()
    const moved = position - this.lastPosition
    const at = this.lastAt
    this.lastPosition = position
    this.lastAt = now
    // The same song started over (repeat one, or dragged back to the start) is a new listen
    if (moved < -5 && position < 3 && this.session) { this.begin(this.session, position); return }
    // A jump (seek) or a step backwards is not listening
    if (at === null || moved <= 0 || moved > 3 || !this.session) return
    const step = Math.min(Math.max(now - at, 0), MAX_STEP_MS)
    if (step <= 0) return
    this.playedMs += step
    const counts = !this.counted && this.playedMs >= playThresholdMs(durationSeconds)
    if (counts) this.counted = true
    recordListening(this.session, step, counts)
  }
}

const sameSession = (session: Track, track: Track): boolean =>
  session.id === track.id || sameSong({ title: session.title, artist: session.artists }, { title: track.title, artist: track.artists })
