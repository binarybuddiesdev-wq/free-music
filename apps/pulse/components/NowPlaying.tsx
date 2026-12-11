'use client'
import { useEffect, useRef, useState } from 'react'
import { ChevronDown, Heart, ListMusic, MessageSquareQuote } from 'lucide-react'
import { Cover } from './Cover'
import { Lyrics } from './Lyrics'
import { Seekbar } from './Seekbar'
import { useArtworkTint } from './useArtworkTint'
import { useSettings } from '@/stores/settings'
import { VersionSwitch } from './VersionSwitch'
import { VideoStage } from './VideoStage'
import { PlayerMenu } from './PlayerMenu'
import { StatsForNerds } from './StatsForNerds'
import { Transport } from './Transport'
import { currentTrack, usePlayer } from '@/stores/player'
import { useLibrary } from '@/stores/library'
import { formatTime } from '@/lib/media'

const EXIT_MS = 280

/** Full-screen player: artwork-coloured backdrop, big cover, controls and synced lyrics. */
export function NowPlaying() {
  const track = usePlayer(currentTrack)
  const expanded = usePlayer((s) => s.expanded)
  const playing = usePlayer((s) => s.wantsPlay)
  const progress = usePlayer((s) => s.progress)
  const duration = usePlayer((s) => s.duration)
  const liked = useLibrary((s) => (track ? Boolean(s.liked[track.id]) : false))
  const [lyricsOnly, setLyricsOnly] = useState(false)
  const [visible, setVisible] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const tintEnabled = useSettings((s) => s.artworkTheme)

  // Mount while open, and stay mounted for the exit animation
  useEffect(() => {
    if (expanded) { setVisible(true); return }
    const t = window.setTimeout(() => setVisible(false), EXIT_MS)
    return () => window.clearTimeout(t)
  }, [expanded])

  useEffect(() => {
    if (!expanded) return
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    rootRef.current?.focus()
    return () => { document.body.style.overflow = previous }
  }, [expanded, visible])

  useArtworkTint(rootRef, track?.cover, tintEnabled, visible)

  if (!track || !visible) return null
  return (
    <div ref={rootRef} tabIndex={-1} className={`np${expanded ? '' : ' is-leaving'}`} role="dialog" aria-modal="true" aria-label="Now Playing" data-lyrics={lyricsOnly} onKeyDown={(e) => { if (e.key === 'Escape') usePlayer.getState().setExpanded(false) }}>
      <div className="np-bg" key={track.id} aria-hidden="true">
        {track.cover && <Backdrop src={track.cover} />}
      </div>
      <header className="np-top">
        <button className="glass-btn" onClick={() => usePlayer.getState().setExpanded(false)} aria-label="Close Now Playing" data-tip="Close · Esc"><ChevronDown size={22} /></button>
        <div className="np-top-right">
          <PlayerMenu />
          <button className={`glass-btn np-lyrics-toggle${lyricsOnly ? ' is-on' : ''}`} onClick={() => setLyricsOnly((v) => !v)} aria-label="Lyrics" aria-pressed={lyricsOnly} data-tip="Lyrics"><MessageSquareQuote size={20} /></button>
          <button className="glass-btn" onClick={() => usePlayer.getState().setQueueOpen(true)} aria-label="Queue" data-tip="Queue"><ListMusic size={20} /></button>
        </div>
      </header>
      <div className="np-body">
        <section className="np-player">
          {track.video
            ? <div className="np-art is-video" data-playing={playing}><VideoStage key={`stage-${track.id}`} track={track} /></div>
            : <div className="np-art" data-playing={playing}><Cover src={track.cover} /></div>}
          <VersionSwitch key={`version-${track.id}`} track={track} />
          <div className="np-meta" key={`meta-${track.id}`}>
            <div><b>{track.title}</b><i>{track.artists}</i></div>
            <button className={`glass-btn${liked ? ' is-liked' : ''}`} aria-label={liked ? 'Unlike' : 'Like'} aria-pressed={liked} onClick={() => useLibrary.getState().toggleLike(track)}><Heart size={20} fill={liked ? 'currentColor' : 'none'} /></button>
          </div>
          <Seekbar value={progress} max={duration} onSeek={(t) => usePlayer.getState().seek(t)} label="Playback position" />
          <div className="np-times"><span>{formatTime(progress)}</span><span>-{formatTime(Math.max(0, duration - progress))}</span></div>
          <Transport large />
          <StatsForNerds />
        </section>
        <section className="np-lyrics" aria-label="Lyrics"><Lyrics /></section>
      </div>
    </div>
  )
}

function Backdrop({ src }: { src: string }) {
  // eslint-disable-next-line @next/next/no-img-element -- decorative blurred backdrop
  return <img src={src} alt="" referrerPolicy="no-referrer" />
}
