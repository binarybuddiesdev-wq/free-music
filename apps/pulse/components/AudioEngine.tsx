'use client'
import { useEffect, useRef } from 'react'
import { currentTrack, usePlayer } from '@/stores/player'
import { useLibrary } from '@/stores/library'
import { streamUrl } from '@/lib/use-api'
import type { Track } from '@/lib/types'

const MAX_FAILURES_IN_ROW = 2
const HEALTHY_PLAY_SECONDS = 15
const failures = { count: 0 }

/** The only owner of the <audio> element. Everything else drives playback through the player store. */
export function AudioEngine() {
  const audioRef = useRef<HTMLAudioElement>(null)
  const track = usePlayer(currentTrack)
  const nextTrack = usePlayer((s) => s.queue[s.index + 1] ?? null)
  const wantsPlay = usePlayer((s) => s.wantsPlay)
  const seekN = usePlayer((s) => s.seekRequest.n)
  const retries = useRef(0)
  const radioFor = useRef<string | null>(null)
  const trackId = track?.id

  // New track → new source
  useEffect(() => {
    const el = audioRef.current
    if (!el) return
    retries.current = 0
    if (!trackId) {
      el.removeAttribute('src')
      el.load()
      return
    }
    usePlayer.getState().setLoading(true)
    el.src = streamUrl(trackId)
    if (usePlayer.getState().wantsPlay) void el.play().catch(onPlayRejected)
    if (track) useLibrary.getState().remember(track)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `track` is only read to remember it; trackId is the real trigger
  }, [trackId])

  // The store says play/pause → the element follows
  useEffect(() => {
    const el = audioRef.current
    if (!el || !trackId) return
    if (wantsPlay) { if (el.paused) void el.play().catch(onPlayRejected) } else if (!el.paused) el.pause()
  }, [wantsPlay, trackId])

  // Seek requests
  useEffect(() => {
    const el = audioRef.current
    if (!el || seekN === 0) return
    el.currentTime = usePlayer.getState().seekRequest.time
  }, [seekN])

  // Warm the next track: resolving its stream URL is the slow part
  useEffect(() => {
    if (!nextTrack) return
    const controller = new AbortController()
    fetch(streamUrl(nextTrack.id), { headers: { Range: 'bytes=0-1' }, signal: controller.signal }).catch(() => undefined)
    return () => controller.abort()
  }, [nextTrack])

  // Radio: when the queue is about to run out, append YouTube Music's "up next"
  useEffect(() => {
    if (!trackId || nextTrack || radioFor.current === trackId) return
    radioFor.current = trackId
    fetch(`/api/next?id=${trackId}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((json: { tracks?: Track[] } | null) => { if (json?.tracks?.length) usePlayer.getState().extend(json.tracks) })
      .catch(() => { radioFor.current = null })
  }, [trackId, nextTrack])

  useMediaSession(track)
  useKeyboard()

  return (
    <audio
      ref={audioRef}
      preload="auto"
      onPlay={() => usePlayer.getState().setPlaying(true)}
      onPause={(e) => { if (!e.currentTarget.ended) usePlayer.getState().setPlaying(false) }}
      onWaiting={() => usePlayer.getState().setLoading(true)}
      onPlaying={() => usePlayer.getState().setLoading(false)}
      onCanPlay={() => usePlayer.getState().setLoading(false)}
      onLoadedMetadata={(e) => usePlayer.getState().setProgress(e.currentTarget.currentTime, e.currentTarget.duration)}
      onTimeUpdate={(e) => {
        const el = e.currentTarget
        // A track that has really played (not just started) proves the source works again
        if (el.currentTime > HEALTHY_PLAY_SECONDS) failures.count = 0
        usePlayer.getState().setProgress(el.currentTime, el.duration)
      }}
      onEnded={() => usePlayer.getState().next(false)}
      onError={(e) => {
        const el = e.currentTarget
        if (!trackId || !el.getAttribute('src')) return
        if (retries.current < 1) {
          // One quiet retry: the server re-resolves a stale stream URL
          retries.current += 1
          const at = el.currentTime
          el.src = `${streamUrl(trackId)}&retry=${retries.current}`
          el.currentTime = at
          void el.play().catch(onPlayRejected)
          return
        }
        failures.count += 1
        if (failures.count >= MAX_FAILURES_IN_ROW) {
          // Several tracks in a row failing means the source is the problem, not the songs: stop instead of cycling the queue
          el.pause()
          usePlayer.setState({ wantsPlay: false, loading: false, error: 'Playback is unavailable right now. Stopped after repeated errors.' })
          failures.count = 0
          return
        }
        usePlayer.getState().fail('This track could not be played. Skipping…')
        window.setTimeout(() => { if (usePlayer.getState().queue[usePlayer.getState().index]?.id === trackId) usePlayer.getState().next(true) }, 1200)
      }}
    />
  )
}

function onPlayRejected(err: unknown) {
  // AbortError: the source changed mid-start, which is normal. NotAllowedError: the browser wants a gesture first.
  if (err instanceof DOMException && err.name === 'AbortError') return
  usePlayer.getState().setPlaying(false)
}

function useMediaSession(track: Track | null) {
  useEffect(() => {
    if (!('mediaSession' in navigator)) return
    if (!track) { navigator.mediaSession.metadata = null; return }
    navigator.mediaSession.metadata = new MediaMetadata({
      title: track.title,
      artist: track.artists,
      album: track.album,
      artwork: track.cover ? [{ src: track.cover, sizes: '544x544', type: 'image/jpeg' }] : [],
    })
  }, [track])

  useEffect(() => {
    if (!('mediaSession' in navigator)) return
    const s = () => usePlayer.getState()
    navigator.mediaSession.setActionHandler('play', () => usePlayer.setState({ wantsPlay: true }))
    navigator.mediaSession.setActionHandler('pause', () => usePlayer.setState({ wantsPlay: false }))
    navigator.mediaSession.setActionHandler('previoustrack', () => s().prev())
    navigator.mediaSession.setActionHandler('nexttrack', () => s().next(true))
    navigator.mediaSession.setActionHandler('seekto', (d) => { if (typeof d.seekTime === 'number') s().seek(d.seekTime) })
    return () => {
      for (const a of ['play', 'pause', 'previoustrack', 'nexttrack', 'seekto'] as const) navigator.mediaSession.setActionHandler(a, null)
    }
  }, [])
}

function useKeyboard() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return
      if (t && (t.closest('input, textarea, select, [contenteditable="true"]') || (e.key === ' ' && t.closest('button, a, [role="slider"]')))) return
      const s = usePlayer.getState()
      if (e.key === ' ') { e.preventDefault(); s.toggle() }
      else if (e.key === 'ArrowRight') s.seek(Math.min(s.duration || Infinity, s.progress + 5))
      else if (e.key === 'ArrowLeft') s.seek(Math.max(0, s.progress - 5))
      else if (e.key.toLowerCase() === 'n') s.next(true)
      else if (e.key.toLowerCase() === 'p') s.prev()
      else if (e.key === 'Escape' && s.expanded) s.setExpanded(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
}
