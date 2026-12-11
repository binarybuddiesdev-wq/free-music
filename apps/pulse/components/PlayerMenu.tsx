'use client'
import Link from 'next/link'
import { Gauge, SlidersHorizontal } from 'lucide-react'
import { Popover } from '@/components/ui/Popover'
import { Segmented } from '@/components/ui/Segmented'
import { Slider } from '@/components/ui/Slider'
import { SleepTimerPanel } from './SleepTimerPanel'
import { SPEEDS, VIDEO_HEIGHTS } from '@/lib/settings'
import { usePlayer } from '@/stores/player'
import { useSettings } from '@/stores/settings'

/** Quick controls for how playback sounds and when it stops. The full set lives in Settings. */
export function PlayerMenu({ direction = 'down' }: { direction?: 'up' | 'down' }) {
  const speed = useSettings((s) => s.speed)
  const crossfade = useSettings((s) => s.crossfadeSeconds)
  const set = useSettings((s) => s.set)
  const sleeping = usePlayer((s) => s.sleep !== null)
  const isVideo = usePlayer((s) => Boolean(s.queue[s.index]?.video))
  const videoHeight = useSettings((s) => s.videoHeight)
  return (
    <Popover label="Playback options" direction={direction}
      trigger={({ open, toggle, id }) => (
        <button className={`glass-btn${open || sleeping ? ' is-on' : ''}`} aria-haspopup="dialog" aria-expanded={open} aria-controls={open ? id : undefined} aria-label="Playback options" data-tip="Playback options" onClick={toggle}>
          <SlidersHorizontal size={20} />
        </button>
      )}>
      <div className="menu-section">
        <div className="menu-title"><span><Gauge size={14} aria-hidden="true" /> Speed</span></div>
        <Segmented label="Playback speed" value={speed} onChange={(v) => set('speed', v)} options={SPEEDS.map((v) => ({ value: v, label: `${v}×` }))} />
      </div>
      <div className="menu-section">
        <Slider label="Crossfade" min={0} max={12} value={crossfade} display={crossfade === 0 ? 'Off' : `${crossfade} s`} onChange={(v) => set('crossfadeSeconds', v)} />
      </div>
      {isVideo && (
        <div className="menu-section">
          <div className="menu-title"><span>Video quality</span></div>
          <Segmented label="Video quality" value={videoHeight} onChange={(v) => set('videoHeight', v)} options={[{ value: 0, label: 'Auto' }, ...VIDEO_HEIGHTS.map((h) => ({ value: h as number, label: `${h}p` }))]} />
        </div>
      )}
      <SleepTimerPanel />
      <Link href="/settings" className="menu-link" onClick={() => usePlayer.getState().setExpanded(false)}>Equalizer and more settings →</Link>
    </Popover>
  )
}
