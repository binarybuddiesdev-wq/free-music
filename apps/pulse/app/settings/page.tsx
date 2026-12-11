'use client'
import { EqualizerPanel } from '@/components/settings/EqualizerPanel'
import { ScrobblePanel } from '@/components/settings/ScrobblePanel'
import { Segmented } from '@/components/ui/Segmented'
import { Slider } from '@/components/ui/Slider'
import { Switch } from '@/components/ui/Switch'
import { SPEEDS } from '@/lib/settings'
import { useSettings } from '@/stores/settings'
import type { AudioQuality } from '@/lib/types'

const QUALITY_OPTIONS: { value: AudioQuality; label: string }[] = [
  { value: 'auto', label: 'Automatic' },
  { value: 'high', label: 'High' },
  { value: 'low', label: 'Data saver' },
]
const SHORTCUTS: [string, string][] = [
  ['Space', 'Play or pause'], ['← →', 'Seek 5 seconds'], ['N / P', 'Next / previous'], ['S', 'Shuffle'], ['R', 'Repeat'], ['L', 'Open or close Now Playing'], ['Q', 'Queue'], ['Esc', 'Close panels'],
]

export default function SettingsPage() {
  const s = useSettings()
  return (
    <div className="page settings">
      <h1 className="hero">Settings</h1>

      <section className="panel" aria-labelledby="h-playback">
        <h2 id="h-playback">Playback</h2>
        <Slider label="Crossfade" min={0} max={12} value={s.crossfadeSeconds} display={s.crossfadeSeconds === 0 ? 'Off' : `${s.crossfadeSeconds} s`} onChange={(v) => s.set('crossfadeSeconds', v)} />
        <p className="hint">Songs overlap smoothly. With crossfade off, the next song is still preloaded so there is no gap.</p>
        <div className="field">
          <span className="field-label">Speed</span>
          <Segmented label="Playback speed" value={s.speed} onChange={(v) => s.set('speed', v)} options={SPEEDS.map((v) => ({ value: v, label: `${v}×` }))} />
        </div>
        <div className="field">
          <span className="field-label">Audio quality</span>
          <Segmented label="Audio quality" value={s.quality} onChange={(v) => s.set('quality', v)} options={QUALITY_OPTIONS} />
        </div>
        <p className="hint">Automatic uses the smaller stream on slow connections and when your device asks for data saving.</p>
        <Switch label="Normalize volume" description="Turns loud songs down so every track sounds about equally loud" checked={s.normalizeVolume} onChange={(v) => s.set('normalizeVolume', v)} />
      </section>

      <section className="panel" aria-labelledby="h-eq">
        <h2 id="h-eq">Equalizer</h2>
        <EqualizerPanel />
      </section>

      <ScrobblePanel />

      <section className="panel" aria-labelledby="h-dl">
        <h2 id="h-dl">Downloads</h2>
        <Switch label="Download liked songs" description="Save every song you like so it plays without a connection" checked={s.autoDownloadLiked} onChange={(v) => s.set('autoDownloadLiked', v)} />
        <Switch label="Wi-Fi only" description="Do not download on mobile data or with data saver on" checked={s.wifiOnlyDownloads} onChange={(v) => s.set('wifiOnlyDownloads', v)} />
      </section>

      <section className="panel" aria-labelledby="h-look">
        <h2 id="h-look">Appearance</h2>
        <Switch label="Colours from artwork" description="Tint the player with colours taken from the current cover" checked={s.artworkTheme} onChange={(v) => s.set('artworkTheme', v)} />
        <Switch label="Reduce motion" description="Stop the drifting backdrop and soften animations" checked={s.reduceMotion} onChange={(v) => s.set('reduceMotion', v)} />
        <Switch label="Stats for nerds" description="Show codec, bitrate and sample rate in Now Playing" checked={s.statsForNerds} onChange={(v) => s.set('statsForNerds', v)} />
      </section>

      <section className="panel" aria-labelledby="h-keys">
        <h2 id="h-keys">Keyboard shortcuts</h2>
        <dl className="shortcuts">
          {SHORTCUTS.map(([key, what]) => (<div key={key}><dt><kbd>{key}</kbd></dt><dd>{what}</dd></div>))}
        </dl>
      </section>

      <button className="btn" onClick={() => s.reset()}>Reset settings</button>
    </div>
  )
}
