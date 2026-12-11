'use client'
import { useEffect, useRef, useState } from 'react'
import { Maximize2, PictureInPicture2 } from 'lucide-react'
import { Cover } from './Cover'
import { VideoSync, type VideoStatus } from '@/audio/video-sync'
import type { Track } from '@/lib/types'

/** The picture of a music video: muted, kept in step with the audio, with fullscreen and picture-in-picture. */
export function VideoStage({ track }: { track: Track }) {
  const stage = useRef<HTMLDivElement>(null)
  const video = useRef<HTMLVideoElement>(null)
  const [status, setStatus] = useState<VideoStatus>('loading')
  const canPip = typeof document !== 'undefined' && document.pictureInPictureEnabled

  useEffect(() => {
    const el = video.current
    if (!el) return
    const sync = new VideoSync(el, setStatus)
    sync.start()
    return () => sync.dispose()
  }, [])

  // Both can be refused (no user gesture, policy, unsupported codec): the picture simply stays where it is
  const togglePip = () => {
    const request = document.pictureInPictureElement ? document.exitPictureInPicture() : video.current?.requestPictureInPicture()
    void request?.catch(() => undefined)
  }
  const toggleFullscreen = () => {
    const request = document.fullscreenElement ? document.exitFullscreen() : stage.current?.requestFullscreen()
    void request?.catch(() => undefined)
  }

  return (
    <div ref={stage} className="stage" data-status={status}>
      <Cover src={track.cover} className="stage-poster" />
      <video ref={video} className="stage-video" muted playsInline aria-label={`Music video: ${track.title}`} />
      {status === 'error' && <p className="stage-note">The video could not be loaded. The music keeps playing.</p>}
      <div className="stage-controls">
        {canPip && <button className="glass-btn small" aria-label="Picture in picture" data-tip="Picture in picture" onClick={togglePip}><PictureInPicture2 size={17} /></button>}
        <button className="glass-btn small" aria-label="Fullscreen" data-tip="Fullscreen" onClick={toggleFullscreen}><Maximize2 size={17} /></button>
      </div>
    </div>
  )
}
