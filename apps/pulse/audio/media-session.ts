import { useEffect } from 'react'
import { currentTrack, usePlayer } from '@/stores/player'

/** Lock-screen and hardware-key controls, and the "now playing" card the operating system shows. */
export function useMediaSession(): void {
  const track = usePlayer(currentTrack)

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
    const handlers: [MediaSessionAction, MediaSessionActionHandler][] = [
      ['play', () => usePlayer.setState({ wantsPlay: true })],
      ['pause', () => usePlayer.setState({ wantsPlay: false })],
      ['previoustrack', () => s().prev()],
      ['nexttrack', () => s().next(true)],
      ['seekto', (d) => { if (typeof d.seekTime === 'number') s().seek(d.seekTime) }],
      ['seekforward', (d) => s().seek(Math.min(s().duration || Infinity, s().progress + (d.seekOffset ?? 10)))],
      ['seekbackward', (d) => s().seek(Math.max(0, s().progress - (d.seekOffset ?? 10)))],
    ]
    for (const [action, handler] of handlers) navigator.mediaSession.setActionHandler(action, handler)
    return () => { for (const [action] of handlers) navigator.mediaSession.setActionHandler(action, null) }
  }, [])

  // Keep the OS scrubber in step with playback
  const duration = usePlayer((s) => s.duration)
  const progress = usePlayer((s) => s.progress)
  const playing = usePlayer((s) => s.wantsPlay)
  useEffect(() => {
    if (!('mediaSession' in navigator) || !track || !(duration > 0)) return
    navigator.mediaSession.playbackState = playing ? 'playing' : 'paused'
    try {
      navigator.mediaSession.setPositionState({ duration, position: Math.min(progress, duration), playbackRate: 1 })
    } catch {
      // Some browsers reject a position that is momentarily outside the duration; the next update corrects it
    }
    // Position is only pushed when playback starts, stops or the track changes, not on every tick
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [track?.id, duration, playing])
}
