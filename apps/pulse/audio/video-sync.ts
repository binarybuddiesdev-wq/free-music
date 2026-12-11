import { resolveVideoHeight } from '@/lib/settings'
import { SEEK_COOLDOWN_MS, syncPlan } from '@/lib/video-sync-math'
import { currentTrack, usePlayer } from '@/stores/player'
import { useSettings } from '@/stores/settings'
import { audioClock } from './clock'

export type VideoStatus = 'loading' | 'playing' | 'error'

const TICK_MS = 250
type ConnectionInfo = { saveData?: boolean; effectiveType?: string }

/**
 * Plays a music video's picture on a silent <video>, slaved to the audio that is the real clock. The audio engine is
 * never touched: this only reads its element and follows the player store, so music keeps playing, with every effect
 * on it, even if the picture stalls or fails.
 */
export class VideoSync {
  private trackId: string | null = null
  private height = 0
  /** What "Auto" resolved to for the current video. Decided once per video: the connection estimate fluctuates, and a reload per fluctuation would stutter the picture. */
  private autoHeight = 0
  private lastSeekAt = 0
  private retried = false
  private timer: number | null = null
  private unsubscribe: (() => void)[] = []

  constructor(private readonly video: HTMLVideoElement, private readonly onStatus: (status: VideoStatus) => void) {}

  start(): void {
    const v = this.video
    v.muted = true
    v.playsInline = true
    v.disablePictureInPicture = false
    v.addEventListener('playing', this.onPlaying)
    v.addEventListener('waiting', this.onWaiting)
    v.addEventListener('error', this.onError)
    this.unsubscribe.push(
      usePlayer.subscribe(() => this.followTrack()),
      useSettings.subscribe(() => this.followTrack()),
    )
    this.followTrack()
    this.timer = window.setInterval(() => this.tick(), TICK_MS)
  }

  dispose(): void {
    if (this.timer !== null) window.clearInterval(this.timer)
    this.unsubscribe.forEach((fn) => fn())
    const v = this.video
    v.removeEventListener('playing', this.onPlaying)
    v.removeEventListener('waiting', this.onWaiting)
    v.removeEventListener('error', this.onError)
    v.pause()
    v.removeAttribute('src')
    v.load()
  }

  private readonly onPlaying = (): void => this.onStatus('playing')
  private readonly onWaiting = (): void => this.onStatus('loading')

  private readonly onError = (): void => {
    if (!this.video.getAttribute('src')) return
    if (!this.retried && this.trackId) {
      // One quiet retry: the server re-resolves a stale stream URL
      this.retried = true
      this.video.src = `${this.url(this.trackId)}&retry=1`
      return
    }
    this.onStatus('error')
  }

  private url(id: string): string {
    return `/api/stream?id=${id}&kind=video&h=${this.height}`
  }

  /** Load the video for the current track (and height setting) when either changed. */
  private followTrack(): void {
    const track = currentTrack(usePlayer.getState())
    const id = track?.video ? track.id : null
    if (id !== this.trackId) this.autoHeight = resolveVideoHeight(0, (navigator as Navigator & { connection?: ConnectionInfo }).connection)
    const chosen = useSettings.getState().videoHeight
    const height = chosen > 0 ? chosen : this.autoHeight
    if (id === this.trackId && height === this.height) return
    const resumeAt = id !== null && id === this.trackId ? this.video.currentTime : 0
    this.trackId = id
    this.height = height
    this.retried = false
    if (!id) {
      this.video.pause()
      this.video.removeAttribute('src')
      this.video.load()
      return
    }
    this.onStatus('loading')
    this.video.src = this.url(id)
    if (resumeAt > 0) this.video.addEventListener('loadedmetadata', () => { this.video.currentTime = resumeAt }, { once: true })
  }

  private tick(): void {
    const audio = audioClock.element()
    const v = this.video
    if (!audio || !this.trackId || !v.getAttribute('src')) return
    const state = usePlayer.getState()
    const audioRunning = state.wantsPlay && !audio.paused && audio.readyState >= HTMLMediaElement.HAVE_FUTURE_DATA
    if (!audioRunning) {
      if (!v.paused) v.pause()
      if (v.readyState > 0 && Math.abs(v.currentTime - audio.currentTime) > 0.1) v.currentTime = audio.currentTime
      return
    }
    if (v.readyState === 0) return
    const canSeek = Date.now() - this.lastSeekAt > SEEK_COOLDOWN_MS
    const plan = syncPlan(v.currentTime - audio.currentTime, audio.playbackRate, canSeek)
    if (plan.seek) {
      this.lastSeekAt = Date.now()
      v.currentTime = audio.currentTime + 0.05
    }
    if (Math.abs(v.playbackRate - plan.rate) > 0.001) v.playbackRate = plan.rate
    if (v.paused) void v.play().catch(() => undefined) // autoplay of a muted video is allowed; a rejection just means not yet
  }
}
