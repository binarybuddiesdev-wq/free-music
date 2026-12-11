'use client'
import { useEffect, useState } from 'react'
import { formatCountdown, sleepRemainingMs, SLEEP_PRESET_MINUTES, startSleepTimer } from '@/lib/sleep'
import { usePlayer } from '@/stores/player'

/** Counts down once a second while a timed sleep is active. */
function useRemaining(): number | null {
  const sleep = usePlayer((s) => s.sleep)
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (sleep?.mode !== 'timer') return
    const id = window.setInterval(() => setNow(Date.now()), 1000)
    setNow(Date.now())
    return () => window.clearInterval(id)
  }, [sleep])
  return sleepRemainingMs(sleep, now)
}

export function SleepTimerPanel() {
  const sleep = usePlayer((s) => s.sleep)
  const setSleep = usePlayer((s) => s.setSleep)
  const remaining = useRemaining()
  return (
    <div className="menu-section">
      <div className="menu-title">
        <span>Sleep timer</span>
        {sleep && <button className="link-btn" onClick={() => setSleep(null)}>Cancel</button>}
      </div>
      {remaining !== null && <p className="menu-status" aria-live="polite">Stopping in {formatCountdown(remaining)}</p>}
      {sleep?.mode === 'track' && <p className="menu-status">Stopping after this song</p>}
      <div className="chips tight" role="group" aria-label="Sleep timer">
        {SLEEP_PRESET_MINUTES.map((m) => (
          <button key={m} type="button" className="chip" onClick={() => setSleep(startSleepTimer(m, Date.now()))}>{m} min</button>
        ))}
        <button type="button" className="chip" aria-pressed={sleep?.mode === 'track'} onClick={() => setSleep({ mode: 'track' })}>End of song</button>
      </div>
    </div>
  )
}
