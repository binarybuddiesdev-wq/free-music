'use client'
import { useEffect } from 'react'
import { PlaybackEngine } from '@/audio/engine'
import { useMediaSession } from '@/audio/media-session'
import { useRadio } from '@/audio/radio'
import { useShortcuts } from '@/audio/shortcuts'

/** Mounts the playback engine (the only owner of audio output) and the integrations around it. Renders nothing. */
export function AudioEngine() {
  useEffect(() => {
    const engine = new PlaybackEngine()
    engine.start()
    return () => engine.dispose()
  }, [])
  useMediaSession()
  useRadio()
  useShortcuts()
  return null
}
