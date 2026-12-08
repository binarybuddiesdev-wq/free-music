'use client'
import { useEffect, useRef, useCallback } from 'react'
import { usePlayerStore, playElement } from '@/stores/player.store'
import { useQueueStore } from '@/stores/queue.store'
import { useSettingsStore, applyTheme, applyFontSize, EQ_PRESETS } from '@/stores/settings.store'
import { getAudioQualityUrl } from '@/lib/utils'
import { getOfflineSong } from '@/lib/offline-storage'
import { getActiveQueue } from '@/lib/queue-logic'
import { recommendationsUrl } from '@/lib/api-urls'
import { fetchJson } from '@/lib/fetch-json'
import { isSleepTimerDue } from '@/lib/settings-persist'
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
const EQ_FREQUENCIES = [31, 62, 125, 250, 500, 1000, 2000, 4000, 8000, 16000]
const FLAT_EQ = EQ_FREQUENCIES.map(() => 0)

function clearTimer(ref: { current: Timer | null }) {
  if (ref.current) clearTimeout(ref.current)
  ref.current = null
}

export function AudioManager() {
  const audioRef = useRef<HTMLAudioElement>(null)
  const preloadRef = useRef<HTMLAudioElement>(null)

  // ── Crossfade state ──
  const isFadingRef = useRef(false)
  const fadeFrameRef = useRef<number | null>(null)
  // Song a crossfade already skipped away from: the old element keeps firing timeupdate near its end
  // until the next source loads, which must not trigger a second skip
  const crossfadedSongIdRef = useRef<string | null>(null)

  // ── Source / error state ──
  const consecutiveErrorsRef = useRef(0)
  const currentBlobUrlRef = useRef<string | null>(null)
  const skipTimeoutRef = useRef<Timer | null>(null)
  const bufferingTimerRef = useRef<Timer | null>(null)
  const hasDowngradedForTrackRef = useRef(false)
  // Song whose source is currently applied to the element (the store may already point at the next one)
  const loadedSongRef = useRef<Song | null>(null)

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
  const audioQuality = useSettingsStore((s) => s.audioQuality)
  const gapless = useSettingsStore((s) => s.gapless)
  const sleepTimerEnd = useSettingsStore((s) => s.sleepTimerEnd)
  const setSleepTimer = useSettingsStore((s) => s.setSleepTimer)
  const eqEnabled = useSettingsStore((s) => s.eqEnabled)
  const eqPreset = useSettingsStore((s) => s.eqPreset)
  const eqCustom = useSettingsStore((s) => s.eqCustom)

  const audioContextRef = useRef<AudioContext | null>(null)
  const eqFiltersRef = useRef<BiquadFilterNode[]>([])
  const sourceNodeRef = useRef<MediaElementAudioSourceNode | null>(null)

  // ── Crossfade helpers ──

  const cancelFadeFrame = useCallback(() => {
    if (fadeFrameRef.current !== null) cancelAnimationFrame(fadeFrameRef.current)
    fadeFrameRef.current = null
  }, [])

  /** Ramps the element volume; a newer ramp replaces the running one. `onEnd` runs only if it completes. */
  const fadeVolume = useCallback(
    (targetVol: number, durationSec: number, onEnd?: () => void) => {
      cancelFadeFrame()
      const el = audioRef.current
      if (!el) return
      if (durationSec <= 0) {
        el.volume = targetVol
        onEnd?.()
        return
      }
      const startVol = el.volume
      const startTime = performance.now()
      const durationMs = durationSec * 1000

      const step = (now: number) => {
        const progress = Math.min(1, (now - startTime) / durationMs)
        el.volume = Math.max(0, Math.min(1, startVol + (targetVol - startVol) * progress))
        if (progress < 1) {
          fadeFrameRef.current = requestAnimationFrame(step)
        } else {
          fadeFrameRef.current = null
          onEnd?.()
        }
      }
      fadeFrameRef.current = requestAnimationFrame(step)
    },
    [cancelFadeFrame]
  )

  /** Abandons any running fade (pause, seek back, track change, `ended`) and restores the user's volume. */
  const cancelFade = useCallback(() => {
    const wasRunning = isFadingRef.current || fadeFrameRef.current !== null
    cancelFadeFrame()
    isFadingRef.current = false
    crossfadedSongIdRef.current = null
    const el = audioRef.current
    if (wasRunning && el) el.volume = usePlayerStore.getState().volume
  }, [cancelFadeFrame])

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

  // 1. Theme & font size
  useEffect(() => {
    applyTheme(theme)
    applyFontSize(fontSize)

    if (theme === 'system') {
      const media = window.matchMedia('(prefers-color-scheme: dark)')
      const handleThemeChange = () => applyTheme('system')
      media.addEventListener('change', handleThemeChange)
      return () => media.removeEventListener('change', handleThemeChange)
    }
  }, [theme, fontSize])

  // 2. Register the audio element with the store; release blob URLs and animation frames on unmount
  useEffect(() => {
    setAudioRef(audioRef as React.RefObject<HTMLAudioElement | null>)
    return () => {
      if (currentBlobUrlRef.current) URL.revokeObjectURL(currentBlobUrlRef.current)
      cancelFadeFrame()
    }
  }, [setAudioRef, cancelFadeFrame])

  // 3a. Volume & mute sync (never reloads the source or recreates blob URLs)
  useEffect(() => {
    const el = audioRef.current
    if (el) {
      el.volume = volume
      el.muted = muted
    }
  }, [volume, muted])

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

  // 3c. Audio source: IndexedDB offline blob first, CDN quality URL otherwise
  useEffect(() => {
    const el = audioRef.current
    if (!el || !currentSong) return

    let isSubscribed = true
    const isSameSong = loadedSongRef.current?.id === currentSong.id

    clearTimer(skipTimeoutRef)
    clearTimer(bufferingTimerRef)
    if (!isSameSong) hasDowngradedForTrackRef.current = false
    // The user moved on while the old track was fading out
    if (isFadingRef.current) cancelFade()

    const updateAudioSource = async () => {
      // The exact same song already plays from an offline blob: nothing to reload
      if (isSameSong && currentBlobUrlRef.current) return

      const offlineRecord = await getOfflineSong(currentSong.id)
      if (!isSubscribed) return

      let targetUrl: string
      if (offlineRecord?.blob) {
        if (currentBlobUrlRef.current) URL.revokeObjectURL(currentBlobUrlRef.current)
        currentBlobUrlRef.current = URL.createObjectURL(offlineRecord.blob)
        targetUrl = currentBlobUrlRef.current
      } else {
        if (currentBlobUrlRef.current) {
          URL.revokeObjectURL(currentBlobUrlRef.current)
          currentBlobUrlRef.current = null
        }
        targetUrl = getAudioQualityUrl(currentSong.downloadUrl, audioQuality)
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
        const resumeAt = isSameSong ? el.currentTime : 0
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
  }, [currentSong, audioQuality, skipUnplayableTrack, cancelFade])

  // 4. Sleep timer — always PAUSES (never toggles, which could start playback)
  useEffect(() => {
    if (!sleepTimerEnd) return
    const interval = setInterval(() => {
      if (isSleepTimerDue(sleepTimerEnd, Date.now())) {
        usePlayerStore.getState().pause()
        setSleepTimer(0)
        showToast('Sleep timer ended. Playback paused.')
      }
    }, 1000)
    return () => clearInterval(interval)
  }, [sleepTimerEnd, setSleepTimer])

  // 5. Gapless preloading: warm up the next CDN track's metadata only
  const queue = useQueueStore((s) => s.queue)
  const qIndex = useQueueStore((s) => s.qIndex)
  const shuffleOn = useQueueStore((s) => s.shuffleOn)
  const shuffledQueue = useQueueStore((s) => s.shuffledQueue)

  useEffect(() => {
    const preload = preloadRef.current
    if (!gapless || !isPlaying || !preload) return
    const nextSong = getActiveQueue({ queue, shuffledQueue, qIndex, shuffleOn })[qIndex + 1]
    if (!nextSong) return

    let isSubscribed = true
    getOfflineSong(nextSong.id).then((offlineRecord) => {
      // Downloaded tracks play from IndexedDB — nothing to warm up over the network
      if (!isSubscribed || offlineRecord?.blob) return
      const nextUrl = getAudioQualityUrl(nextSong.downloadUrl, audioQuality)
      if (nextUrl && preload.src !== nextUrl) preload.src = nextUrl
    })

    return () => {
      isSubscribed = false
    }
  }, [gapless, isPlaying, queue, qIndex, shuffleOn, shuffledQueue, audioQuality])

  // 6. Audio graph: source -> EQ filters -> analyser -> output. Always built so the visualizer
  // follows the real audio; with EQ off every filter gain is 0, so the sound is unchanged.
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

        const analyser = ctx.createAnalyser()
        analyser.fftSize = 64
        analyser.smoothingTimeConstant = 0.8
        globalAnalyser = analyser

        // createMediaElementSource may be called only once per element
        if (!sourceNodeRef.current) {
          try {
            el.crossOrigin = 'anonymous'
            const src = ctx.createMediaElementSource(el)
            sourceNodeRef.current = src
            let lastNode: AudioNode = src
            filters.forEach((filter) => {
              lastNode.connect(filter)
              lastNode = filter
            })
            lastNode.connect(analyser)
            analyser.connect(ctx.destination)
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

  // Update EQ gains whenever EQ settings change
  useEffect(() => {
    setupEqualizer()
    const filters = eqFiltersRef.current
    if (!filters.length) return
    const presetGains = eqPreset === 'custom' ? eqCustom : (EQ_PRESETS[eqPreset] ?? eqCustom)
    const gains = eqEnabled && eqPreset !== 'flat' ? presetGains : FLAT_EQ
    filters.forEach((filter, i) => {
      filter.gain.value = gains[i] ?? 0
    })
  }, [eqEnabled, eqPreset, eqCustom, setupEqualizer])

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
          el.volume = player.volume
          crossfadedSongIdRef.current = null
          return
        }
        player.next()
        // The same song again (single-song repeat-all) restarts at 0 synchronously, so the guard against
        // re-triggering on the old song's end is no longer needed and would block every later loop
        if (usePlayerStore.getState().currentSong?.id === song.id) crossfadedSongIdRef.current = null
        el.volume = 0
        fadeVolume(player.volume, Math.min(2, seconds / 2))
      })
    }

    const onTimeUpdate = () => {
      const player = usePlayerStore.getState()
      player.setProgress(el.currentTime)

      const { autoplay, crossfade } = useSettingsStore.getState()
      const queueState = useQueueStore.getState()
      const song = player.currentSong
      if (!song) return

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

    const onPlaying = () => {
      clearTimer(bufferingTimerRef)
      clearTimer(skipTimeoutRef)
      consecutiveErrorsRef.current = 0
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
      const song = usePlayerStore.getState().currentSong
      if (song) skipUnplayableTrack(song.title)
      else usePlayerStore.getState().setIsLoading(false)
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
  }, [fadeVolume, cancelFade, prefetchRecommendations, requestRecommendations, skipUnplayableTrack])

  // 8. Lock-screen controls and keyboard shortcuts
  useMediaSession(audioRef, currentSong, isPlaying)
  useKeyboardShortcuts(audioRef)

  return (
    <>
      <audio ref={audioRef} id="ytm-audio" preload="metadata" crossOrigin="anonymous" className="hidden" />
      <audio ref={preloadRef} id="ytm-preload-audio" preload="metadata" crossOrigin="anonymous" className="hidden" />
    </>
  )
}
