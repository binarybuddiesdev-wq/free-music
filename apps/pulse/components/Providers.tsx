'use client'
import { useEffect } from 'react'
import { useLibrary } from '@/stores/library'
import { useLyricsOffset } from '@/stores/lyrics-offset'
import { useDownloads } from '@/stores/downloads'
import { useScrobble } from '@/stores/scrobble'
import { useSettings } from '@/stores/settings'

/** Restores the saved library after hydration (skipHydration keeps server and client markup identical). */
export function Providers({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    void useLibrary.persist.rehydrate()
    void useSettings.persist.rehydrate()
    void useLyricsOffset.persist.rehydrate()
    void useDownloads.getState().hydrate()
    void useScrobble.persist.rehydrate()
  }, [])
  // Keep liked songs offline when asked: on toggle, and for every new like
  useEffect(() => {
    const sync = () => {
      if (!useSettings.getState().autoDownloadLiked || !useDownloads.getState().ready) return
      for (const track of Object.values(useLibrary.getState().liked)) useDownloads.getState().download(track)
    }
    const unsubs = [useLibrary.subscribe((s, p) => { if (s.liked !== p.liked) sync() }), useSettings.subscribe((s, p) => { if (s.autoDownloadLiked && !p.autoDownloadLiked) sync() }), useDownloads.subscribe((s, p) => { if (s.ready && !p.ready) sync() })]
    return () => unsubs.forEach((u) => u())
  }, [])
  // Offline shell. Not in development: a cached dev bundle would hide code changes.
  useEffect(() => {
    if (process.env.NODE_ENV === 'production' && 'serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => undefined)
  }, [])
  const reduce = useSettings((s) => s.reduceMotion)
  useEffect(() => { document.documentElement.dataset.motion = reduce ? 'reduced' : 'full' }, [reduce])
  return <>{children}</>
}
