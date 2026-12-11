import { useEffect, useRef } from 'react'
import { peekNext, usePlayer } from '@/stores/player'
import type { Track } from '@/lib/types'

/** When the queue is about to run out, append YouTube Music's "up next" for the current track so playback never stops. */
export function useRadio(): void {
  const trackId = usePlayer((s) => s.queue[s.index]?.id)
  const hasNext = usePlayer((s) => peekNext(s) >= 0 && peekNext(s) !== s.index)
  const asked = useRef<string | null>(null)

  useEffect(() => {
    if (!trackId || hasNext || asked.current === trackId) return
    asked.current = trackId
    const controller = new AbortController()
    fetch(`/api/next?id=${trackId}`, { signal: controller.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((json: { tracks?: Track[] } | null) => { if (json?.tracks?.length) usePlayer.getState().extend(json.tracks) })
      .catch(() => { if (!controller.signal.aborted) asked.current = null }) // allow another try later
    return () => controller.abort()
  }, [trackId, hasNext])
}
