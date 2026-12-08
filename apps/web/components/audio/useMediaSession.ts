'use client'
import { useEffect, type RefObject } from 'react'
import { usePlayerStore } from '@/stores/player.store'
import type { Song } from '@/types/music'

const DEFAULT_SEEK_SECONDS = 10
const ARTWORK_SIZES = ['96x96', '128x128', '256x256', '512x512']

/** Lock-screen / hardware-key integration: metadata, playback state and action handlers. */
export function useMediaSession(
  audioRef: RefObject<HTMLAudioElement | null>,
  currentSong: Song | null,
  isPlaying: boolean
) {
  // Metadata only changes with the track
  useEffect(() => {
    if (!('mediaSession' in navigator) || !currentSong) return
    navigator.mediaSession.metadata = new MediaMetadata({
      title: currentSong.title,
      artist: currentSong.artist,
      album: currentSong.album || 'YouTube Music',
      artwork: currentSong.image ? ARTWORK_SIZES.map((sizes) => ({ src: currentSong.image, sizes, type: 'image/jpeg' })) : [],
    })
  }, [currentSong])

  useEffect(() => {
    if (!('mediaSession' in navigator)) return
    navigator.mediaSession.playbackState = isPlaying ? 'playing' : 'paused'
  }, [isPlaying])

  // Handlers are registered once and read the latest state on demand
  useEffect(() => {
    if (!('mediaSession' in navigator)) return
    const session = navigator.mediaSession
    const player = () => usePlayerStore.getState()
    const now = () => audioRef.current?.currentTime ?? player().progress
    const seekBy = (delta: number) => player().seek(Math.min(player().duration, Math.max(0, now() + delta)))

    const handlers: Array<[MediaSessionAction, MediaSessionActionHandler]> = [
      ['play', () => { if (!player().isPlaying) player().togglePlay() }],
      ['pause', () => player().pause()],
      ['previoustrack', () => player().prev()],
      ['nexttrack', () => player().next()],
      ['seekto', (d) => { if (d.seekTime !== undefined) player().seek(d.seekTime) }],
      ['seekforward', (d) => seekBy(d.seekOffset || DEFAULT_SEEK_SECONDS)],
      ['seekbackward', (d) => seekBy(-(d.seekOffset || DEFAULT_SEEK_SECONDS))],
    ]
    for (const [action, handler] of handlers) {
      try { session.setActionHandler(action, handler) } catch { /* action unsupported by this browser */ }
    }
    return () => {
      for (const [action] of handlers) {
        try { session.setActionHandler(action, null) } catch { /* ignore */ }
      }
    }
  }, [audioRef])
}
