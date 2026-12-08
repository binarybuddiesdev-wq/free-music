'use client'
import { useEffect, useRef } from 'react'
import { usePlayerStore } from '@/stores/player.store'
import { loadYouTubeApi, YT_STATE_ENDED, type YTPlayer } from '@/lib/youtube-iframe'

const POLL_MS = 500

interface VideoPlayerProps {
  videoId: string
  /** Where playback starts, in seconds (the audio position when the user switched to video). */
  startAt?: number
}

/**
 * Embedded music video wired into the player lifecycle: while it plays it mirrors its position and
 * duration into the player store, so switching back to audio resumes where the video stopped, and
 * the video ending advances the queue like an audio track would.
 */
export function VideoPlayer({ videoId, startAt = 0 }: VideoPlayerProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  // Read once on mount of each video: a later position change must not rebuild the player
  const startAtRef = useRef(startAt)

  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    let cancelled = false
    let player: YTPlayer | null = null
    let pollTimer: ReturnType<typeof setInterval> | null = null

    // The API replaces the element it is given, so hand it a throwaway child
    const mount = document.createElement('div')
    mount.style.cssText = 'width:100%;height:100%'
    container.appendChild(mount)

    const syncStore = () => {
      if (!player) return
      try {
        const time = player.getCurrentTime()
        const duration = player.getDuration()
        const store = usePlayerStore.getState()
        if (Number.isFinite(time) && time > 0) {
          store.setSavedTimeForVideo(time)
          store.setProgress(time)
        }
        if (Number.isFinite(duration) && duration > 0) store.setDuration(duration)
      } catch {
        // Player is being torn down
      }
    }

    loadYouTubeApi()
      .then((YT) => {
        if (cancelled) return
        player = new YT.Player(mount, {
          videoId,
          host: 'https://www.youtube-nocookie.com',
          playerVars: { autoplay: 1, rel: 0, modestbranding: 1, playsinline: 1, start: Math.floor(startAtRef.current) },
          events: {
            onReady: () => {
              usePlayerStore.getState().setIsLoading(false)
              pollTimer = setInterval(syncStore, POLL_MS)
            },
            onStateChange: ({ data }) => {
              if (data === YT_STATE_ENDED) usePlayerStore.getState().next()
            },
          },
        })
      })
      .catch(() => {
        // Script blocked or offline: the container stays empty and the user can switch back to audio
      })

    return () => {
      cancelled = true
      if (pollTimer) clearInterval(pollTimer)
      try { player?.destroy() } catch { /* already gone */ }
      mount.remove()
    }
  }, [videoId])

  return <div ref={containerRef} style={{ width: '100%', height: '100%' }} />
}
