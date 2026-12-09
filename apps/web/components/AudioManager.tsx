'use client'
import { useEffect, useRef, useCallback } from 'react'
import { usePlayerStore, playElement } from '@/stores/player.store'
import { useQueueStore } from '@/stores/queue.store'
import { useSettingsStore, applyTheme, applyFontSize, applyUiMode, EQ_PRESETS } from '@/stores/settings.store'
import { getAudioQualityUrl } from '@/lib/utils'
import { getOfflineSong } from '@/lib/offline-storage'
import { getActiveQueue } from '@/lib/queue-logic'
import { recommendationsUrl } from '@/lib/api-urls'
import { fetchJson } from '@/lib/fetch-json'
import { isSleepTimerDue } from '@/lib/settings-persist'
import { decidePlaybackError } from '@/lib/playback-recovery'
import { PrefetchSlot } from '@/lib/prefetch-cache'
import { RESUME_KEY, parseResume, resumePositionFor, serializeResume, shouldSaveResume } from '@/lib/resume-position'
import { sleepFadeLevel } from '@/lib/sleep-fade'
import { compressorSettings } from '@/lib/audio-params'
import { showToast } from '@/components/ui/Toast'
import { useKeyboardShortcuts } from '@/components/audio/useKeyboardShortcuts'
import { useMediaSession } from '@/components/audio/useMediaSession'
import type { Song } from '@/types/music'

let globalAnalyser: AnalyserNode | null = null

export function getAudioAnalyser(): AnalyserNode | null {
  return globalAnalyser
}

type Timer = ReturnType<typeof setTimeout>

const MAX_CONSECUTIVE_ERRORS = 3
const SKIP_DELAY_MS = 1000
const SLOW_CONNECTION_MS = 4000
const PREFETCH_WINDOW_SECONDS = 12
const MIN_PREFETCH_DURATION_SECONDS = 15
/** Start buffering the next track once this share of the current one has played */
const NEXT_TRACK_PREFETCH_RATIO = 0.3
/** A track larger than this is streamed normally instead of being held in memory */
const MAX_PREFETCH_BYTES = 25 * 1024 * 1024
const EQ_FREQUENCIES = [31, 62, 125, 250, 500, 1000, 2000, 4000, 8000, 16000]
const FLAT_EQ = EQ_FREQUENCIES.map(() => 0)

function clearTimer(ref: { current: Timer | null }) {
  if (ref.current) clearTimeout(ref.current)
  ref.current = null
}

function prefetchKey(songId: string, quality: string): string {
  return `${songId}@${quality}`
}

function readStoredResume() {
  try {
    return parseResume(window.localStorage.getItem(RESUME_KEY))
  } catch {
    // Storage blocked: nothing to resume
    return null
  }
}

export function AudioManager() {
  const audioRef = useRef<HTMLAudioElement>(null)

  // ── Crossfade state ──
  const isFadingRef = useRef(false)
  const fadeFrameRef = useRef<number | null>(null)
  const fadeTimerRef = useRef<Timer | null>(null)
  // Song a crossfade already skipped away from: the old element keeps firing timeupdate near its end
  // until the next source loads, which must not trigger a second skip
  const crossfadedSongIdRef = useRef<string | null>(null)

  // ── Source / error state ──
  const consecutiveErrorsRef = useRef(0)
  const retriesRef = useRef(0)
  // Set when the connection dropped mid-track: playback resumes by itself when it returns
  const resumeOnOnlineRef = useRef(false)
  const currentBlobUrlRef = useRef<string | null>(null)
  const skipTimeoutRef = useRef<Timer | null>(null)
  const bufferingTimerRef = useRef<Timer | null>(null)
  const hasDowngradedForTrackRef = useRef(false)
  // Song whose source is currently applied to the element (the store may already point at the next one)
  const loadedSongRef = useRef<Song | null>(null)

  // ── Resume position ──
  const lastResumeSaveRef = useRef(0)

  // ── Next-track prefetch (memory only; downloads live in IndexedDB) ──
  const prefetchSlotRef = useRef<PrefetchSlot | null>(null)
  const prefetchingKeyRef = useRef<string | null>(null)
  const prefetchAttemptedKeyRef = useRef<string | null>(null)
  const prefetchAbortRef = useRef<AbortController | null>(null)

  // ── Recommendations state ──
  const recsRequestRef = useRef<{ songId: string; promise: Promise<Song[]> } | null>(null)
  const lastPrefetchedSongIdRef = useRef<string | null>(null)

  const currentSong = usePlayerStore((s) => s.currentSong)
  const isPlaying = usePlayerStore((s) => s.isPlaying)
  const volume = usePlayerStore((s) => s.volume)
  const muted = usePlayerStore((s) => s.muted)
  const setAudioRef = usePlayerStore((s) => s.setAudioRef)

  const theme = useSettingsStore((s) => s.theme)
  const fontSize = useSettingsStore((s) => s.fontSize)
  const uiMode = useSettingsStore((s) => s.uiMode)
  const audioQuality = useSettingsStore((s) => s.audioQuality)
  const gapless = useSettingsStore((s) => s.gapless)
  const sleepTimerEnd = useSettingsStore((s) => s.sleepTimerEnd)
  const setSleepTimer = useSettingsStore((s) => s.setSleepTimer)
  const eqEnabled = useSettingsStore((s) => s.eqEnabled)
  const eqPreset = useSettingsStore((s) => s.eqPreset)
  const eqCustom = useSettingsStore((s) => s.eqCustom)
  const normalizeVolume = useSettingsStore((s) => s.normalizeVolume)

  const audioContextRef = useRef<AudioContext | null>(null)
  const eqFiltersRef = useRef<BiquadFilterNode[]>([])
  const sourceNodeRef = useRef<MediaElementAudioSourceNode | null>(null)
  const compressorRef = useRef<DynamicsCompressorNode | null>(null)
  const makeupGainRef = useRef<GainNode | null>(null)
  // Crossfade level (0..1) and sleep-timer fade level live on Web Audio gain nodes: they ramp on the
  // audio clock, so they keep working in background tabs and on iOS (where element.volume is read-only)
  const fadeGainRef = useRef<GainNode | null>(null)
  const sleepGainRef = useRef<GainNode | null>(null)

  const getPrefetchSlot = useCallback((): PrefetchSlot => {
    if (!prefetchSlotRef.current) {
      prefetchSlotRef.current = new PrefetchSlot({
        createUrl: (blob) => URL.createObjectURL(blob),
        revokeUrl: (url) => URL.revokeObjectURL(url),
      })
    }
    return prefetchSlotRef.current
  }, [])

  // ── Crossfade helpers ──

  const cancelFadeFrame = useCallback(() => {
    if (fadeFrameRef.current !== null) cancelAnimationFrame(fadeFrameRef.current)
    fadeFrameRef.current = null
    clearTimer(fadeTimerRef)
  }, [])

  /** Current crossfade level, 0..1 */
  const getFadeLevel = useCallback((): number => {
    const gain = fadeGainRef.current
    if (gain) return gain.gain.value
    const el = audioRef.current
    const userVolume = usePlayerStore.getState().volume
    return el && userVolume > 0 ? Math.min(1, el.volume / userVolume) : 1
  }, [])

  /** Sets the crossfade level at once (no ramp) */
  const setFadeLevel = useCallback((level: number) => {
    const gain = fadeGainRef.current
    const ctx = audioContextRef.current
    if (gain && ctx) {
      gain.gain.cancelScheduledValues(ctx.currentTime)
      gain.gain.setValueAtTime(level, ctx.currentTime)
      return
    }
    const el = audioRef.current
    if (el) el.volume = Math.max(0, Math.min(1, level * usePlayerStore.getState().volume))
  }, [])

  /** Ramps the crossfade level; a newer ramp replaces the running one. `onEnd` runs only if it completes. */
  const fadeVolume = useCallback(
    (targetLevel: number, durationSec: number, onEnd?: () => void) => {
      cancelFadeFrame()
      const startLevel = getFadeLevel()
      if (durationSec <= 0) {
        setFadeLevel(targetLevel)
        onEnd?.()
        return
      }

      const gain = fadeGainRef.current
      const ctx = audioContextRef.current
      if (gain && ctx) {
        const now = ctx.currentTime
        gain.gain.cancelScheduledValues(now)
        gain.gain.setValueAtTime(startLevel, now)
        gain.gain.linearRampToValueAtTime(targetLevel, now + durationSec)
        fadeTimerRef.current = setTimeout(() => {
          fadeTimerRef.current = null
          onEnd?.()
        }, durationSec * 1000)
        return
      }

      // No Web Audio graph (unsupported or CORS fallback): ramp the element volume per frame
      const startTime = performance.now()
      const durationMs = durationSec * 1000
      const step = (now: number) => {
        const progress = Math.min(1, (now - startTime) / durationMs)
        setFadeLevel(startLevel + (targetLevel - startLevel) * progress)
        if (progress < 1) {
          fadeFrameRef.current = requestAnimationFrame(step)
        } else {
          fadeFrameRef.current = null
          onEnd?.()
        }
      }
      fadeFrameRef.current = requestAnimationFrame(step)
    },
    [cancelFadeFrame, getFadeLevel, setFadeLevel]
  )

  /** Abandons any running fade (pause, seek back, track change, `ended`) and restores full level. */
  const cancelFade = useCallback(() => {
    const wasRunning = isFadingRef.current || fadeFrameRef.current !== null || fadeTimerRef.current !== null
    cancelFadeFrame()
    isFadingRef.current = false
    crossfadedSongIdRef.current = null
    if (wasRunning) setFadeLevel(1)
  }, [cancelFadeFrame, setFadeLevel])

  // ── Recommendations ──

  /** One request per seed song, shared by the end-of-queue prefetch and the `ended` handler. */
  const requestRecommendations = useCallback((seed: Song): Promise<Song[]> => {
    const inflight = recsRequestRef.current
    if (inflight?.songId === seed.id) return inflight.promise
    const promise: Promise<Song[]> = fetchJson<{ songs?: Song[] }>(recommendationsUrl(seed))
      .then((data) => (Array.isArray(data.songs) ? data.songs : []))
      .catch(() => {
        // Forget the failed request so the next caller retries instead of reusing an empty answer
        if (recsRequestRef.current?.promise === promise) recsRequestRef.current = null
        return []
      })
    recsRequestRef.current = { songId: seed.id, promise }
    return promise
  }, [])

  const prefetchRecommendations = useCallback(
    async (seed: Song) => {
      if (lastPrefetchedSongIdRef.current === seed.id) return
      lastPrefetchedSongIdRef.current = seed.id
      const songs = await requestRecommendations(seed)
      // The queue may have been replaced while the request was in flight: never append to a different session
      if (usePlayerStore.getState().currentSong?.id !== seed.id) return
      if (songs.length > 0) useQueueStore.getState().appendSongs(songs)
    },
    [requestRecommendations]
  )

  // ── Next-track prefetch ──

  /** Buffers the next CDN track in memory so the change starts instantly (gapless/crossfade). */
  const prefetchNextTrack = useCallback(
    async (current: Song) => {
      const { gapless: gaplessOn, audioQuality: quality } = useSettingsStore.getState()
      if (!gaplessOn || typeof navigator === 'undefined' || !navigator.onLine) return
      // Respect Data Saver
      const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection
      if (connection?.saveData) return

      const queueState = useQueueStore.getState()
      const next = getActiveQueue(queueState)[queueState.qIndex + 1]
      if (!next || next.id === current.id) return
      const key = prefetchKey(next.id, quality)
      const slot = getPrefetchSlot()
      if (slot.has(key) || prefetchingKeyRef.current === key || prefetchAttemptedKeyRef.current === key) return
      prefetchAttemptedKeyRef.current = key

      const url = getAudioQualityUrl(next.downloadUrl, quality)
      if (!url) return
      prefetchingKeyRef.current = key
      prefetchAbortRef.current?.abort()
      const controller = new AbortController()
      prefetchAbortRef.current = controller
      try {
        // Downloaded tracks play from IndexedDB: nothing to warm up over the network
        if ((await getOfflineSong(next.id))?.blob) return
        const res = await fetch(url, { signal: controller.signal })
        if (!res.ok) return
        const declared = Number(res.headers.get('content-length') ?? 0)
        if (declared > MAX_PREFETCH_BYTES) return
        const blob = await res.blob()
        if (blob.size === 0 || blob.size > MAX_PREFETCH_BYTES) return
        // The queue or track may have changed while downloading: only keep what is still the next track
        const latest = useQueueStore.getState()
        const stillNext = getActiveQueue(latest)[latest.qIndex + 1]?.id === next.id
        if (!stillNext || usePlayerStore.getState().currentSong?.id !== current.id) return
        slot.put(key, blob)
      } catch {
        // Aborted or network failure: the track simply streams normally when its turn comes
      } finally {
        if (prefetchingKeyRef.current === key) prefetchingKeyRef.current = null
      }
    },
    [getPrefetchSlot]
  )

  // Shared by the <audio> error handler and tracks that have no playable URL at all
  const skipUnplayableTrack = useCallback((title: string) => {
    const player = usePlayerStore.getState()
    player.setIsLoading(false)
    consecutiveErrorsRef.current += 1
    if (consecutiveErrorsRef.current >= MAX_CONSECUTIVE_ERRORS) {
      player.setIsPlaying(false)
      showToast('Playback stopped: Multiple tracks failed to load. Please check your connection.')
      return
    }
    showToast(`Failed to play "${title}". Skipping to next track.`)
    clearTimer(skipTimeoutRef)
    skipTimeoutRef.current = setTimeout(() => usePlayerStore.getState().next(), SKIP_DELAY_MS)
  }, [])

  /** Reloads the current source and continues from `position` (network blip, connection restored). */
  const reloadAt = useCallback((position: number, autoplay: boolean) => {
    const el = audioRef.current
    if (!el || !el.src) return
    const resume = () => {
      try {
        el.currentTime = position
      } catch {
        // Metadata not usable yet: start from the beginning rather than failing
      }
      if (autoplay) playElement(el)
    }
    el.addEventListener('loadedmetadata', resume, { once: true })
    el.load()
  }, [])

  // 1. Theme, interface mode & font size
  useEffect(() => {
    applyTheme(theme)
    applyFontSize(fontSize)
    applyUiMode(uiMode)

    if (theme === 'system') {
      const media = window.matchMedia('(prefers-color-scheme: dark)')
      const handleThemeChange = () => applyTheme('system')
      media.addEventListener('change', handleThemeChange)
      return () => media.removeEventListener('change', handleThemeChange)
    }
  }, [theme, fontSize, uiMode])

  // 2. Register the audio element with the store; release blob URLs and animation frames on unmount
  useEffect(() => {
    setAudioRef(audioRef as React.RefObject<HTMLAudioElement | null>)
    const slot = prefetchSlotRef
    const prefetchAbort = prefetchAbortRef
    return () => {
      if (currentBlobUrlRef.current) URL.revokeObjectURL(currentBlobUrlRef.current)
      slot.current?.clear()
      prefetchAbort.current?.abort()
      cancelFadeFrame()
    }
  }, [setAudioRef, cancelFadeFrame])

  // 3a. Volume & mute sync (never reloads the source or recreates blob URLs)
  useEffect(() => {
    const el = audioRef.current
    if (el) {
      // With a fade running on the element (no Web Audio) the level is applied by the ramp itself
      el.volume = fadeGainRef.current ? volume : Math.max(0, Math.min(1, volume * (isFadingRef.current ? getFadeLevel() : 1)))
      el.muted = muted
    }
  }, [volume, muted, getFadeLevel])

  // 3b. Play/pause sync
  useEffect(() => {
    const el = audioRef.current
    if (!el) return
    if (!isPlaying) {
      // A fade that outlives a pause would resume playback by advancing the queue
      cancelFade()
      el.pause()
      return
    }
    if (el.src) playElement(el)
  }, [isPlaying, cancelFade])

  // 3c. Audio source: IndexedDB offline blob first, then the prefetched next track, then the CDN URL
  useEffect(() => {
    const el = audioRef.current
    if (!el || !currentSong) return

    let isSubscribed = true
    const isSameSong = loadedSongRef.current?.id === currentSong.id
    const isFirstLoad = loadedSongRef.current === null

    clearTimer(skipTimeoutRef)
    clearTimer(bufferingTimerRef)
    if (!isSameSong) {
      hasDowngradedForTrackRef.current = false
      retriesRef.current = 0
      resumeOnOnlineRef.current = false
      prefetchAttemptedKeyRef.current = null
    }
    // The user moved on while the old track was fading out
    if (isFadingRef.current) cancelFade()

    const updateAudioSource = async () => {
      // The exact same song already plays from a local blob: nothing to reload
      if (isSameSong && currentBlobUrlRef.current) return

      const offlineRecord = await getOfflineSong(currentSong.id)
      if (!isSubscribed) return

      let targetUrl: string
      if (offlineRecord?.blob) {
        if (currentBlobUrlRef.current) URL.revokeObjectURL(currentBlobUrlRef.current)
        currentBlobUrlRef.current = URL.createObjectURL(offlineRecord.blob)
        targetUrl = currentBlobUrlRef.current
      } else {
        // A track buffered ahead of time starts from memory; the slot hands its URL over to us
        const prefetched = isSameSong ? null : getPrefetchSlot().take(prefetchKey(currentSong.id, audioQuality))
        if (currentBlobUrlRef.current) {
          URL.revokeObjectURL(currentBlobUrlRef.current)
          currentBlobUrlRef.current = null
        }
        if (prefetched) {
          currentBlobUrlRef.current = prefetched
          targetUrl = prefetched
        } else {
          targetUrl = getAudioQualityUrl(currentSong.downloadUrl, audioQuality)
        }
      }

      loadedSongRef.current = currentSong

      // Decryption failed / no media URL: silence the previous track and never leave the spinner running
      if (!targetUrl) {
        el.pause()
        el.removeAttribute('src')
        el.load()
        skipUnplayableTrack(currentSong.title)
        return
      }

      const player = usePlayerStore.getState()
      if (!isSameSong || el.src !== targetUrl) {
        let resumeAt = 0
        if (isSameSong) {
          resumeAt = el.currentTime
        } else if (isFirstLoad && !player.isPlaying) {
          // A restored session: continue where the last visit stopped instead of from 0:00
          resumeAt = resumePositionFor(readStoredResume(), currentSong.id, currentSong.duration)
          if (resumeAt > 0) player.setProgress(resumeAt)
        }
        el.src = targetUrl
        el.volume = player.volume
        el.muted = player.muted
        el.currentTime = resumeAt
        if (player.isPlaying) playElement(el)
      } else if (player.isPlaying && el.paused) {
        playElement(el)
      }
    }

    updateAudioSource()

    return () => {
      isSubscribed = false
    }
  }, [currentSong, audioQuality, skipUnplayableTrack, cancelFade, getPrefetchSlot])

  // 4. Sleep timer — always PAUSES (never toggles, which could start playback). The last seconds fade out.
  useEffect(() => {
    const restoreSleepGain = () => {
      const gain = sleepGainRef.current
      const ctx = audioContextRef.current
      if (gain && ctx) {
        gain.gain.cancelScheduledValues(ctx.currentTime)
        gain.gain.setValueAtTime(1, ctx.currentTime)
      }
    }
    if (!sleepTimerEnd) {
      restoreSleepGain()
      return
    }
    const interval = setInterval(() => {
      const now = Date.now()
      if (isSleepTimerDue(sleepTimerEnd, now)) {
        usePlayerStore.getState().pause()
        setSleepTimer(0)
        showToast('Sleep timer ended. Playback paused.')
        // Back to full level for the next time the user presses play
        setTimeout(restoreSleepGain, 200)
        return
      }
      const gain = sleepGainRef.current
      const ctx = audioContextRef.current
      if (gain && ctx) gain.gain.setTargetAtTime(sleepFadeLevel(sleepTimerEnd, now), ctx.currentTime, 0.4)
    }, 1000)
    return () => {
      clearInterval(interval)
      restoreSleepGain()
    }
  }, [sleepTimerEnd, setSleepTimer])

  // 5. Gapless: when the next track exists, buffer it as soon as the setting turns on / the queue changes
  const queue = useQueueStore((s) => s.queue)
  const qIndex = useQueueStore((s) => s.qIndex)
  const shuffleOn = useQueueStore((s) => s.shuffleOn)
  const shuffledQueue = useQueueStore((s) => s.shuffledQueue)

  useEffect(() => {
    // Turning gapless off frees the buffered track; a changed queue drops a buffer that is no longer "next"
    if (!gapless) {
      prefetchAbortRef.current?.abort()
      prefetchSlotRef.current?.clear()
    }
  }, [gapless])

  useEffect(() => {
    if (!gapless || !isPlaying || !currentSong) return
    const el = audioRef.current
    // Late in the track the time-based trigger below handles it; this covers a queue edit mid-song
    if (el && el.duration > 0 && el.currentTime / el.duration >= NEXT_TRACK_PREFETCH_RATIO) {
      void prefetchNextTrack(currentSong)
    }
  }, [gapless, isPlaying, currentSong, prefetchNextTrack, queue, qIndex, shuffleOn, shuffledQueue, audioQuality])

  // 6. Audio graph: source -> EQ filters -> compressor -> make-up gain -> analyser -> sleep gain -> fade gain
  // -> output. Always built so the visualizer follows the real audio; with EQ off every filter gain is 0
  // and the compressor is neutral, so the sound is unchanged.
  const setupEqualizer = useCallback(() => {
    const el = audioRef.current
    if (!el || typeof window === 'undefined') return

    try {
      const AudioContextClass =
        window.AudioContext || (window as typeof window & { webkitAudioContext: typeof AudioContext }).webkitAudioContext
      if (!AudioContextClass) return

      if (!audioContextRef.current) {
        const ctx = new AudioContextClass()
        audioContextRef.current = ctx

        const filters = EQ_FREQUENCIES.map((freq) => {
          const f = ctx.createBiquadFilter()
          f.type = 'peaking'
          f.frequency.value = freq
          f.Q.value = 1
          f.gain.value = 0
          return f
        })
        eqFiltersRef.current = filters

        const compressor = ctx.createDynamicsCompressor()
        const makeup = ctx.createGain()
        const analyser = ctx.createAnalyser()
        analyser.fftSize = 64
        analyser.smoothingTimeConstant = 0.8
        const sleepGain = ctx.createGain()
        const fadeGain = ctx.createGain()
        globalAnalyser = analyser

        // createMediaElementSource may be called only once per element
        if (!sourceNodeRef.current) {
          try {
            el.crossOrigin = 'anonymous'
            const src = ctx.createMediaElementSource(el)
            sourceNodeRef.current = src
            let lastNode: AudioNode = src
            for (const node of [...filters, compressor, makeup, analyser, sleepGain, fadeGain]) {
              lastNode.connect(node)
              lastNode = node
            }
            lastNode.connect(ctx.destination)
            compressorRef.current = compressor
            makeupGainRef.current = makeup
            sleepGainRef.current = sleepGain
            fadeGainRef.current = fadeGain
          } catch {
            // If CORS fails, revert crossOrigin so native playback remains audible
            el.removeAttribute('crossorigin')
            sourceNodeRef.current = null
            globalAnalyser = null
          }
        }
      }

      if (audioContextRef.current?.state === 'suspended') {
        audioContextRef.current.resume().catch(() => {})
      }
    } catch {
      // Web Audio unavailable: plain element playback still works
    }
  }, [])

  // Update EQ gains whenever EQ settings change (ramped: stepping a filter gain clicks)
  useEffect(() => {
    setupEqualizer()
    const filters = eqFiltersRef.current
    const ctx = audioContextRef.current
    if (!filters.length || !ctx) return
    const presetGains = eqPreset === 'custom' ? eqCustom : (EQ_PRESETS[eqPreset] ?? eqCustom)
    const gains = eqEnabled && eqPreset !== 'flat' ? presetGains : FLAT_EQ
    filters.forEach((filter, i) => {
      filter.gain.setTargetAtTime(gains[i] ?? 0, ctx.currentTime, 0.03)
    })
  }, [eqEnabled, eqPreset, eqCustom, setupEqualizer])

  // Volume normalisation: a compressor with make-up gain, neutral when off
  useEffect(() => {
    setupEqualizer()
    const compressor = compressorRef.current
    const makeup = makeupGainRef.current
    const ctx = audioContextRef.current
    if (!compressor || !makeup || !ctx) return
    const s = compressorSettings(normalizeVolume)
    const t = ctx.currentTime
    compressor.threshold.setTargetAtTime(s.threshold, t, 0.05)
    compressor.knee.setTargetAtTime(s.knee, t, 0.05)
    compressor.ratio.setTargetAtTime(s.ratio, t, 0.05)
    compressor.attack.setTargetAtTime(s.attack, t, 0.05)
    compressor.release.setTargetAtTime(s.release, t, 0.05)
    makeup.gain.setTargetAtTime(s.makeup, t, 0.05)
  }, [normalizeVolume, setupEqualizer])

  // 6b. Mobile & browser Web Audio unlock on first user interaction
  useEffect(() => {
    const unlockAudioContext = () => {
      if (audioContextRef.current?.state === 'suspended') {
        audioContextRef.current.resume().catch(() => {})
      }
    }
    const events = ['pointerdown', 'touchstart', 'keydown'] as const
    events.forEach((name) => window.addEventListener(name, unlockAudioContext, { passive: true }))
    return () => events.forEach((name) => window.removeEventListener(name, unlockAudioContext))
  }, [])

  // 6c. Connection restored: continue a track that stopped because the network dropped
  useEffect(() => {
    const onOnline = () => {
      const el = audioRef.current
      const song = usePlayerStore.getState().currentSong
      if (!resumeOnOnlineRef.current || !el || !song) return
      resumeOnOnlineRef.current = false
      retriesRef.current = 0
      reloadAt(el.currentTime, true)
      usePlayerStore.setState({ isPlaying: true, isLoading: true })
    }
    window.addEventListener('online', onOnline)
    return () => window.removeEventListener('online', onOnline)
  }, [reloadAt])

  // 6d. Remember where playback stopped (also when the tab is closed)
  useEffect(() => {
    const save = () => {
      const el = audioRef.current
      const song = usePlayerStore.getState().currentSong
      // While a track swap is in flight the element still holds the previous song's position
      if (!el || !song || loadedSongRef.current?.id !== song.id || !Number.isFinite(el.currentTime)) return
      try {
        window.localStorage.setItem(RESUME_KEY, serializeResume(song.id, el.currentTime, Date.now()))
      } catch {
        // Quota or private mode: resuming is a convenience only
      }
    }
    window.addEventListener('pagehide', save)
    const el = audioRef.current
    el?.addEventListener('pause', save)
    return () => {
      window.removeEventListener('pagehide', save)
      el?.removeEventListener('pause', save)
    }
  }, [])

  // 7. Audio element event listeners — attached ONCE; every handler reads the latest state via
  // getState(), so volume/queue changes never detach and re-attach them.
  useEffect(() => {
    const el = audioRef.current
    if (!el) return

    const startCrossfade = (song: Song, seconds: number) => {
      isFadingRef.current = true
      crossfadedSongIdRef.current = song.id
      fadeVolume(0, seconds, () => {
        isFadingRef.current = false
        const player = usePlayerStore.getState()
        // The fade belongs to ONE track in ONE playback session: if the user paused or picked another
        // track meanwhile, advancing now would override that choice
        if (player.currentSong?.id !== song.id || !player.isPlaying) {
          setFadeLevel(1)
          crossfadedSongIdRef.current = null
          return
        }
        player.next()
        // The same song again (single-song repeat-all) restarts at 0 synchronously, so the guard against
        // re-triggering on the old song's end is no longer needed and would block every later loop
        if (usePlayerStore.getState().currentSong?.id === song.id) crossfadedSongIdRef.current = null
        setFadeLevel(0)
        fadeVolume(1, Math.min(2, seconds / 2))
      })
    }

    const onTimeUpdate = () => {
      const player = usePlayerStore.getState()
      player.setProgress(el.currentTime)

      const { autoplay, crossfade } = useSettingsStore.getState()
      const queueState = useQueueStore.getState()
      const song = player.currentSong
      if (!song) return

      // Remember the position (at most every few seconds) for the next visit
      const nowMs = Date.now()
      if (el.currentTime > 0 && loadedSongRef.current?.id === song.id && shouldSaveResume(lastResumeSaveRef.current, nowMs)) {
        lastResumeSaveRef.current = nowMs
        try {
          window.localStorage.setItem(RESUME_KEY, serializeResume(song.id, el.currentTime, nowMs))
        } catch {
          // Quota or private mode: resuming is a convenience only
        }
      }

      // Buffer the next track once enough of this one has played
      if (el.duration > MIN_PREFETCH_DURATION_SECONDS && el.currentTime / el.duration >= NEXT_TRACK_PREFETCH_RATIO) {
        void prefetchNextTrack(song)
      }

      // Autoplay: prefetch recommendations when approaching the end of the queue
      if (
        autoplay &&
        queueState.qIndex >= getActiveQueue(queueState).length - 1 &&
        el.duration > MIN_PREFETCH_DURATION_SECONDS &&
        el.currentTime >= el.duration - PREFETCH_WINDOW_SECONDS
      ) {
        void prefetchRecommendations(song)
      }

      if (crossfade <= 0) return
      const fadeStart = el.duration - crossfade

      // The user sought back out of the fade window: the fade no longer applies
      if (isFadingRef.current && el.currentTime < fadeStart - 0.25) {
        cancelFade()
        return
      }

      // Crossfade near the end of the song
      if (
        queueState.repeatMode !== 'one' &&
        el.duration > crossfade + 2 &&
        el.currentTime >= fadeStart &&
        !isFadingRef.current &&
        song.id !== crossfadedSongIdRef.current &&
        // Only the song that is actually loaded may fade (not one whose source is still being swapped in)
        loadedSongRef.current?.id === song.id
      ) {
        startCrossfade(song, crossfade)
      }
    }

    const onDuration = () => usePlayerStore.getState().setDuration(el.duration)

    const onWaiting = () => {
      const player = usePlayerStore.getState()
      player.setIsLoading(true)
      const song = player.currentSong
      // CDN bitrate adaptive recovery: if buffering stalls on a slow connection, drop to a lighter stream
      if (
        !bufferingTimerRef.current &&
        !hasDowngradedForTrackRef.current &&
        song &&
        !currentBlobUrlRef.current &&
        useSettingsStore.getState().audioQuality === 'high'
      ) {
        bufferingTimerRef.current = setTimeout(() => {
          bufferingTimerRef.current = null
          if (el.paused || usePlayerStore.getState().currentSong?.id !== song.id) return
          hasDowngradedForTrackRef.current = true
          const adaptedUrl = getAudioQualityUrl(song.downloadUrl, 'normal')
          if (adaptedUrl && el.src !== adaptedUrl) {
            const resumeAt = el.currentTime
            el.src = adaptedUrl
            el.currentTime = resumeAt
            playElement(el)
            showToast('Slow connection detected — adapted audio quality for smooth playback')
          }
        }, SLOW_CONNECTION_MS)
      }
    }

    // The browser gave up waiting for data mid-playback: treated like buffering (`stalled` also fires
    // while idle, so only an element that is trying to play counts)
    const onStalled = () => {
      if (!el.paused && el.readyState < 3) onWaiting()
    }

    const onPlaying = () => {
      clearTimer(bufferingTimerRef)
      clearTimer(skipTimeoutRef)
      consecutiveErrorsRef.current = 0
      retriesRef.current = 0
      resumeOnOnlineRef.current = false
      const player = usePlayerStore.getState()
      if (crossfadedSongIdRef.current !== player.currentSong?.id) crossfadedSongIdRef.current = null
      player.setIsLoading(false)
      player.setIsPlaying(true)
    }

    const onPause = () => usePlayerStore.getState().setIsPlaying(false)

    // Playback started without a click (hardware media key, restored session): the Web Audio
    // graph would stay suspended and the track would play silently
    const onPlay = () => {
      const ctx = audioContextRef.current
      if (ctx?.state === 'suspended') ctx.resume().catch(() => {})
    }

    const onCanPlay = () => {
      clearTimer(bufferingTimerRef)
      usePlayerStore.getState().setIsLoading(false)
    }

    const onError = () => {
      const player = usePlayerStore.getState()
      const song = player.currentSong
      if (!song) {
        player.setIsLoading(false)
        return
      }
      const action = decidePlaybackError({
        online: typeof navigator === 'undefined' ? true : navigator.onLine,
        code: el.error?.code ?? 0,
        retries: retriesRef.current,
      })

      if (action === 'retry') {
        // A network blip: reload the same source and carry on from the same second
        retriesRef.current += 1
        player.setIsLoading(true)
        reloadAt(el.currentTime, player.isPlaying)
        return
      }
      if (action === 'wait-online') {
        // No connection: skipping would only burn through the queue. Wait, and resume by itself.
        resumeOnOnlineRef.current = player.isPlaying
        player.setIsLoading(false)
        player.setIsPlaying(false)
        showToast('You are offline — playback will resume when you reconnect')
        return
      }
      skipUnplayableTrack(song.title)
    }

    const onEnded = async () => {
      const playerState = usePlayerStore.getState()
      const song = playerState.currentSong
      // The store already moved on (a crossfade advanced it while this element was still draining): the
      // new track owns the transition, a second next() would skip it
      if (!song || loadedSongRef.current?.id !== song.id) return
      // A fade that is still pending (late animation frame, hidden tab) is superseded by this event
      if (isFadingRef.current) cancelFade()

      const queueState = useQueueStore.getState()
      if (queueState.repeatMode === 'one') {
        el.currentTime = 0
        playElement(el)
        return
      }

      const isAtEnd = queueState.qIndex >= getActiveQueue(queueState).length - 1
      if (isAtEnd && queueState.repeatMode === 'none' && useSettingsStore.getState().autoplay) {
        playerState.setIsLoading(true)
        const songs = await requestRecommendations(song)
        // The user picked something else while we waited: that selection owns what plays next
        if (usePlayerStore.getState().currentSong?.id !== song.id) return
        usePlayerStore.getState().setIsLoading(false)
        if (songs.length > 0) useQueueStore.getState().appendSongs(songs, true)
      }

      usePlayerStore.getState().next()
    }

    const listeners: Array<[keyof HTMLMediaElementEventMap, () => void]> = [
      ['timeupdate', onTimeUpdate],
      ['durationchange', onDuration],
      ['waiting', onWaiting],
      ['stalled', onStalled],
      ['playing', onPlaying],
      ['pause', onPause],
      ['play', onPlay],
      ['canplay', onCanPlay],
      ['error', onError],
      ['ended', onEnded],
    ]
    listeners.forEach(([name, handler]) => el.addEventListener(name, handler))

    return () => {
      clearTimer(bufferingTimerRef)
      clearTimer(skipTimeoutRef)
      listeners.forEach(([name, handler]) => el.removeEventListener(name, handler))
    }
  }, [fadeVolume, setFadeLevel, cancelFade, prefetchRecommendations, prefetchNextTrack, requestRecommendations, skipUnplayableTrack, reloadAt])

  // 8. Lock-screen controls and keyboard shortcuts
  useMediaSession(audioRef, currentSong, isPlaying)
  useKeyboardShortcuts(audioRef)

  return <audio ref={audioRef} id="ytm-audio" preload="metadata" crossOrigin="anonymous" className="hidden" />
}
