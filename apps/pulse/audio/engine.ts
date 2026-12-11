import { effectiveFadeSeconds, equalPowerCurves, normalizationGain, shouldStartCrossfade } from '@/lib/audio-math'
import { EQ_FREQUENCIES } from '@/lib/equalizer'
import { SLEEP_FADE_SECONDS, sleepRemainingMs } from '@/lib/sleep'
import { resolveQuality } from '@/lib/settings'
import type { StreamInfo, Track } from '@/lib/types'
import { offlineUrl } from '@/lib/offline-urls'
import { streamUrl } from '@/lib/use-api'
import { audioClock } from './clock'
import { currentTrack, peekNext, usePlayer } from '@/stores/player'
import { useSettings } from '@/stores/settings'
import { useLibrary } from '@/stores/library'

const MAX_FAILURES_IN_ROW = 2
/** A track that has played this long proves the audio source works, so earlier failures stop counting. */
const HEALTHY_PLAY_SECONDS = 15
const FADE_CURVES = equalPowerCurves()

/**
 * One of two interchangeable players. Audio flows source → fade → normalise → equalizer; while a crossfade runs
 * both decks are audible, afterwards the idle one preloads whatever plays next so the hand-over is gapless.
 */
interface Deck {
  readonly el: HTMLAudioElement
  readonly fade: GainNode
  readonly level: GainNode
  trackId: string | null
  quality: 'high' | 'low'
  retries: number
}

type ConnectionInfo = { saveData?: boolean; effectiveType?: string }

const infoCache = new Map<string, Promise<StreamInfo | null>>()
function fetchInfo(id: string, quality: 'high' | 'low'): Promise<StreamInfo | null> {
  const key = `${id}:${quality}`
  let hit = infoCache.get(key)
  if (!hit) {
    if (infoCache.size > 100) infoCache.clear()
    hit = fetch(`/api/stream-info?id=${id}&q=${quality}`)
      .then((res) => (res.ok ? (res.json() as Promise<StreamInfo>) : null))
      .catch(() => null)
    infoCache.set(key, hit)
    // a failure (offline, upstream hiccup) must not stick: let the next load ask again
    void hit.then((info) => { if (!info) infoCache.delete(key) })
  }
  return hit
}

/**
 * The single owner of audio output. It follows the player store (what should play) and the settings store (how it
 * should sound), and reports progress back. Nothing else creates audio elements or touches the Web Audio graph.
 */
export class PlaybackEngine {
  private readonly ctx = new AudioContext({ latencyHint: 'playback' })
  private readonly master = this.ctx.createGain()
  private readonly filters: BiquadFilterNode[]
  private readonly decks: [Deck, Deck]
  private active: Deck
  private fading: { outgoing: Deck; timer: number } | null = null
  /** Set by the crossfade trigger just before it advances the queue, consumed by the track change it causes. */
  private pendingFadeSeconds = 0
  private failures = 0
  private sleepTimer: number | null = null
  private sleepFadeTimer: number | null = null
  private unsubscribe: (() => void)[] = []
  private disposed = false

  constructor() {
    this.filters = EQ_FREQUENCIES.map((hz, i) => {
      const f = this.ctx.createBiquadFilter()
      f.type = i === 0 ? 'lowshelf' : i === EQ_FREQUENCIES.length - 1 ? 'highshelf' : 'peaking'
      f.frequency.value = hz
      f.Q.value = 1.1
      return f
    })
    const chain = [...this.filters, this.master]
    chain.forEach((node, i) => { if (i < chain.length - 1) node.connect(chain[i + 1]) })
    this.master.connect(this.ctx.destination)
    this.decks = [this.createDeck(0), this.createDeck(1)]
    this.active = this.decks[0]
    this.markActive()
  }

  start(): void {
    const player = usePlayer
    const settings = useSettings
    let prev = player.getState()
    let prevSettings = settings.getState()
    audioClock.element = () => this.active.el
    this.applySettings(prevSettings, null)
    this.syncTrack(null)

    this.unsubscribe.push(
      player.subscribe((s) => {
        const before = prev
        prev = s
        if (currentTrack(s)?.id !== currentTrack(before)?.id) this.syncTrack(before)
        else if (s.queue !== before.queue || s.repeat !== before.repeat || s.shuffle !== before.shuffle) this.preloadNext()
        if (s.wantsPlay !== before.wantsPlay) this.syncPlayState()
        if (s.seekRequest.n !== before.seekRequest.n) this.seekTo(s.seekRequest.time)
        if (s.sleep !== before.sleep) this.syncSleep()
      }),
      settings.subscribe((s) => {
        const before = prevSettings
        prevSettings = s
        this.applySettings(s, before)
      }),
    )
  }

  dispose(): void {
    this.disposed = true
    audioClock.element = () => null
    this.unsubscribe.forEach((fn) => fn())
    this.clearSleep()
    if (this.fading) window.clearTimeout(this.fading.timer)
    for (const deck of this.decks) {
      deck.el.pause()
      deck.el.removeAttribute('src')
      deck.el.load()
      deck.el.remove()
    }
    void this.ctx.close()
  }

  // ── Graph ──────────────────────────────────────────────────────────────

  private createDeck(n: number): Deck {
    const el = document.createElement('audio')
    el.preload = 'auto'
    el.crossOrigin = 'anonymous'
    el.dataset.deck = String(n)
    el.hidden = true
    document.body.appendChild(el)
    const source = this.ctx.createMediaElementSource(el)
    const fade = this.ctx.createGain()
    const level = this.ctx.createGain()
    source.connect(fade).connect(level).connect(this.filters[0])
    const deck: Deck = { el, fade, level, trackId: null, quality: 'high', retries: 0 }
    el.addEventListener('timeupdate', () => this.onTime(deck))
    el.addEventListener('loadedmetadata', () => { if (deck === this.active) usePlayer.getState().setProgress(el.currentTime, el.duration) })
    el.addEventListener('playing', () => { if (deck === this.active) usePlayer.getState().setLoading(false) })
    el.addEventListener('canplay', () => { if (deck === this.active) usePlayer.getState().setLoading(false) })
    el.addEventListener('waiting', () => { if (deck === this.active) usePlayer.getState().setLoading(true) })
    el.addEventListener('play', () => { if (deck === this.active) usePlayer.getState().setPlaying(true) })
    el.addEventListener('pause', () => { if (deck === this.active && !el.ended) usePlayer.getState().setPlaying(false) })
    el.addEventListener('ended', () => { if (deck === this.active) usePlayer.getState().next(false) })
    el.addEventListener('error', () => this.onError(deck))
    return deck
  }

  private markActive(): void {
    for (const d of this.decks) d.el.dataset.active = String(d === this.active)
  }

  private get idle(): Deck {
    return this.decks[0] === this.active ? this.decks[1] : this.decks[0]
  }

  private qualityNow(): 'high' | 'low' {
    const connection = (navigator as Navigator & { connection?: ConnectionInfo }).connection
    return resolveQuality(useSettings.getState().quality, connection)
  }

  // ── Following the stores ───────────────────────────────────────────────

  /** The current track changed (or this is the first sync): hand playback to the right deck. */
  private syncTrack(before: ReturnType<typeof usePlayer.getState> | null): void {
    const state = usePlayer.getState()
    const track = currentTrack(state)
    const fadeSeconds = this.pendingFadeSeconds
    this.pendingFadeSeconds = 0
    this.endFade()
    this.failures = before ? this.failures : 0
    state.setInfo(null)

    if (!track) {
      for (const d of this.decks) this.unload(d)
      return
    }

    const quality = this.qualityNow()
    const outgoing = this.active
    const incoming = this.decks.find((d) => d.trackId === track.id && d.quality === quality && d !== outgoing) ?? this.idle
    if (incoming.trackId !== track.id || incoming.quality !== quality) this.load(incoming, track.id, quality)
    incoming.retries = 0

    const crossfading = fadeSeconds > 0 && !outgoing.el.paused && !!outgoing.trackId
    this.active = incoming
    this.markActive()
    this.resetFade(incoming, crossfading ? 0 : 1)
    state.setLoading(incoming.el.readyState < HTMLMediaElement.HAVE_FUTURE_DATA)
    this.applyLevel(incoming)
    this.applyRate(incoming)
    if (incoming.el.currentTime > 0.5 && incoming.el.ended === false && incoming.trackId === track.id && incoming.el.paused) incoming.el.currentTime = 0

    if (state.wantsPlay) this.playDeck(incoming)
    if (crossfading && state.wantsPlay) this.crossfade(outgoing, incoming, fadeSeconds)
    else this.stopDeck(outgoing)

    useLibrary.getState().remember(track)
    void fetchInfo(track.id, quality).then((info) => {
      if (this.disposed || incoming !== this.active || incoming.trackId !== track.id) return
      usePlayer.getState().setInfo(info)
      this.applyLevel(incoming, info)
    })
    this.preloadNext()
  }

  private syncPlayState(): void {
    const wants = usePlayer.getState().wantsPlay
    if (wants) {
      this.playDeck(this.active)
    } else {
      this.endFade()
      this.active.el.pause()
    }
  }

  private seekTo(time: number): void {
    this.endFade() // a seek in the middle of a crossfade settles on the track being listened to
    if (this.active.el.readyState > 0) this.active.el.currentTime = Math.max(0, time)
    else this.active.el.addEventListener('loadedmetadata', () => { this.active.el.currentTime = time }, { once: true })
  }

  private applySettings(s: ReturnType<typeof useSettings.getState>, before: ReturnType<typeof useSettings.getState> | null): void {
    if (!before || s.eqEnabled !== before.eqEnabled || s.eqGains !== before.eqGains) {
      const now = this.ctx.currentTime
      this.filters.forEach((f, i) => f.gain.setTargetAtTime(s.eqEnabled ? (s.eqGains[i] ?? 0) : 0, now, 0.03))
    }
    if (!before || s.speed !== before.speed) for (const d of this.decks) this.applyRate(d)
    if (!before || s.normalizeVolume !== before.normalizeVolume) {
      const info = usePlayer.getState().info
      this.applyLevel(this.active, info)
    }
  }

  private applyRate(deck: Deck): void {
    const speed = useSettings.getState().speed
    deck.el.defaultPlaybackRate = speed
    deck.el.playbackRate = speed
  }

  private applyLevel(deck: Deck, info: StreamInfo | null = usePlayer.getState().info): void {
    const gain = useSettings.getState().normalizeVolume ? normalizationGain(info?.loudnessDb) : 1
    deck.level.gain.setTargetAtTime(gain, this.ctx.currentTime, 0.05)
  }

  // ── Decks ──────────────────────────────────────────────────────────────

  private load(deck: Deck, id: string, quality: 'high' | 'low'): void {
    deck.trackId = id
    deck.quality = quality
    // A downloaded copy plays from the device; its blob URL belongs to the downloads store, not to this deck
    deck.el.src = offlineUrl(id) ?? streamUrl(id, quality)
    deck.el.load()
  }

  private unload(deck: Deck): void {
    deck.el.pause()
    deck.el.removeAttribute('src')
    deck.el.load()
    deck.trackId = null
  }

  private stopDeck(deck: Deck): void {
    if (deck !== this.active) deck.el.pause()
  }

  private resetFade(deck: Deck, value: number): void {
    const p = deck.fade.gain
    p.cancelScheduledValues(0)
    p.setValueAtTime(value, this.ctx.currentTime)
  }

  private playDeck(deck: Deck): void {
    void this.ctx.resume()
    void deck.el.play().catch((err: unknown) => {
      // AbortError: the source changed mid-start (normal). NotAllowedError: the browser wants a gesture first.
      if (err instanceof DOMException && err.name === 'AbortError') return
      usePlayer.getState().setPlaying(false)
    })
  }

  /** Warm the deck that is not playing with whatever Next would play, so the change of track is instant. */
  private preloadNext(): void {
    if (this.fading || this.disposed) return
    const state = usePlayer.getState()
    const target = peekNext(state)
    const next: Track | undefined = target >= 0 && target !== state.index ? state.queue[target] : undefined
    const idle = this.idle
    if (!next) {
      if (idle.trackId && idle.trackId !== this.active.trackId) this.unload(idle)
      return
    }
    const quality = this.qualityNow()
    if (idle.trackId === next.id && idle.quality === quality) return
    this.load(idle, next.id, quality)
    void fetchInfo(next.id, quality)
  }

  // ── Crossfade ──────────────────────────────────────────────────────────

  private crossfade(outgoing: Deck, incoming: Deck, seconds: number): void {
    const now = this.ctx.currentTime
    for (const [deck, curve] of [[incoming, FADE_CURVES.fadeIn], [outgoing, FADE_CURVES.fadeOut]] as const) {
      deck.fade.gain.cancelScheduledValues(0)
      deck.fade.gain.setValueAtTime(curve[0], now)
      deck.fade.gain.setValueCurveAtTime(curve, now, seconds)
    }
    const timer = window.setTimeout(() => this.endFade(), seconds * 1000 + 60)
    this.fading = { outgoing, timer }
  }

  /** Completes (or cancels) a crossfade immediately: the outgoing deck stops, the incoming one is at full level. */
  private endFade(): void {
    if (!this.fading) return
    const { outgoing, timer } = this.fading
    window.clearTimeout(timer)
    this.fading = null
    if (outgoing !== this.active) outgoing.el.pause()
    this.resetFade(outgoing, 1)
    this.resetFade(this.active, 1)
    this.preloadNext()
  }

  private onTime(deck: Deck): void {
    if (deck !== this.active || this.disposed) return
    const el = deck.el
    const state = usePlayer.getState()
    if (el.currentTime > HEALTHY_PLAY_SECONDS) this.failures = 0
    state.setProgress(el.currentTime, el.duration)

    if (this.fading || el.paused || !state.wantsPlay) return
    const target = peekNext(state)
    if (shouldStartCrossfade({
      currentTime: el.currentTime,
      duration: el.duration,
      fadeSeconds: useSettings.getState().crossfadeSeconds,
      playbackRate: el.playbackRate,
      hasNext: target >= 0 && target !== state.index,
      endsNormally: state.repeat === 'one' || state.sleep?.mode === 'track',
    })) {
      this.pendingFadeSeconds = effectiveFadeSeconds(useSettings.getState().crossfadeSeconds, el.duration)
      state.next(false)
    }
  }

  // ── Errors ─────────────────────────────────────────────────────────────

  private onError(deck: Deck): void {
    if (this.disposed || !deck.trackId || !deck.el.getAttribute('src')) return
    if (deck !== this.active) { this.unload(deck); return } // a failed preload is simply forgotten
    const id = deck.trackId
    if (deck.retries < 1) {
      // One quiet retry: the server re-resolves a stale stream URL
      deck.retries += 1
      const at = deck.el.currentTime
      // If a local copy failed to play, fall back to the network instead of retrying the same blob
      deck.el.src = `${streamUrl(id, deck.quality)}&retry=${deck.retries}`
      deck.el.currentTime = at
      this.playDeck(deck)
      return
    }
    this.failures += 1
    const state = usePlayer.getState()
    if (this.failures >= MAX_FAILURES_IN_ROW) {
      // Several tracks in a row failing means the source is the problem, not the songs: stop instead of cycling the queue
      deck.el.pause()
      usePlayer.setState({ wantsPlay: false, loading: false, error: 'Playback is unavailable right now. Stopped after repeated errors.' })
      this.failures = 0
      return
    }
    state.fail('This track could not be played. Skipping…')
    window.setTimeout(() => {
      if (!this.disposed && currentTrack(usePlayer.getState())?.id === id) usePlayer.getState().next(true)
    }, 1200)
  }

  // ── Sleep timer ────────────────────────────────────────────────────────

  private clearSleep(): void {
    if (this.sleepTimer !== null) window.clearTimeout(this.sleepTimer)
    if (this.sleepFadeTimer !== null) window.clearTimeout(this.sleepFadeTimer)
    this.sleepTimer = this.sleepFadeTimer = null
    this.master.gain.cancelScheduledValues(0)
    this.master.gain.setTargetAtTime(1, this.ctx.currentTime, 0.05)
  }

  private syncSleep(): void {
    this.clearSleep()
    const timer = usePlayer.getState().sleep
    const remaining = sleepRemainingMs(timer, Date.now())
    if (remaining === null) return
    const fadeMs = Math.min(SLEEP_FADE_SECONDS * 1000, remaining)
    this.sleepTimer = window.setTimeout(() => {
      // Fade the master gain out, then pause; the gain is restored when the timer is cleared below
      const now = this.ctx.currentTime
      this.master.gain.cancelScheduledValues(0)
      this.master.gain.setValueAtTime(this.master.gain.value, now)
      this.master.gain.linearRampToValueAtTime(0, now + fadeMs / 1000)
      this.sleepFadeTimer = window.setTimeout(() => {
        usePlayer.setState({ wantsPlay: false, sleep: null })
        this.clearSleep()
      }, fadeMs + 80)
    }, remaining - fadeMs)
  }
}
