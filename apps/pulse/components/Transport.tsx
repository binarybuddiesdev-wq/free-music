'use client'
import { Loader2, Pause, Play, Repeat, Repeat1, Shuffle, SkipBack, SkipForward } from 'lucide-react'
import { usePlayer } from '@/stores/player'

/** Shuffle / previous / play / next / repeat, shared by the dock and the full-screen player. */
export function Transport({ large = false }: { large?: boolean }) {
  const wantsPlay = usePlayer((s) => s.wantsPlay)
  const loading = usePlayer((s) => s.loading && s.wantsPlay)
  const shuffle = usePlayer((s) => s.shuffle)
  const repeat = usePlayer((s) => s.repeat)
  const p = usePlayer.getState
  const size = large ? 30 : 20
  return (
    <div className={`transport${large ? ' large' : ''}`}>
      <button className={`icon-btn${shuffle ? ' is-on' : ''}`} aria-label="Shuffle" aria-pressed={shuffle} data-tip="Shuffle" onClick={() => p().toggleShuffle()}><Shuffle size={large ? 22 : 18} /></button>
      <button className="icon-btn" aria-label="Previous" data-tip="Previous · P" onClick={() => p().prev()}><SkipBack size={size} fill="currentColor" /></button>
      <button className="play-btn" aria-label={wantsPlay ? 'Pause' : 'Play'} data-tip={wantsPlay ? 'Pause · Space' : 'Play · Space'} onClick={() => p().toggle()}>
        {loading ? <Loader2 size={size + 2} className="spin" /> : wantsPlay ? <Pause size={size + 2} fill="currentColor" /> : <Play size={size + 2} fill="currentColor" />}
      </button>
      <button className="icon-btn" aria-label="Next" data-tip="Next · N" onClick={() => p().next(true)}><SkipForward size={size} fill="currentColor" /></button>
      <button className={`icon-btn${repeat !== 'off' ? ' is-on' : ''}`} aria-label={`Repeat ${repeat}`} aria-pressed={repeat !== 'off'} data-tip="Repeat" onClick={() => p().cycleRepeat()}>
        {repeat === 'one' ? <Repeat1 size={large ? 22 : 18} /> : <Repeat size={large ? 22 : 18} />}
      </button>
    </div>
  )
}
