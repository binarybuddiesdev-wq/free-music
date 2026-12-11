'use client'
import { Slider } from '@/components/ui/Slider'
import { Switch } from '@/components/ui/Switch'
import { EQ_FREQUENCIES, EQ_PRESETS, frequencyLabel, matchingPreset } from '@/lib/equalizer'
import { useSettings } from '@/stores/settings'

/** Ten-band equalizer with presets. Changes are heard immediately: the engine follows the settings store. */
export function EqualizerPanel() {
  const enabled = useSettings((s) => s.eqEnabled)
  const gains = useSettings((s) => s.eqGains)
  const set = useSettings((s) => s.set)
  const setBand = useSettings((s) => s.setEqBand)
  const preset = matchingPreset(gains)
  return (
    <div className="eq">
      <Switch label="Equalizer" description="Shape the sound with ten frequency bands" checked={enabled} onChange={(v) => set('eqEnabled', v)} />
      <div className="eq-presets" role="group" aria-label="Equalizer presets">
        {Object.keys(EQ_PRESETS).map((name) => (
          <button key={name} type="button" className="chip" aria-pressed={preset === name} disabled={!enabled} onClick={() => set('eqGains', EQ_PRESETS[name])}>{name}</button>
        ))}
      </div>
      <div className="eq-bands" data-disabled={!enabled}>
        {EQ_FREQUENCIES.map((hz, i) => (
          <div key={hz} className="eq-band">
            <span className="eq-db">{gains[i] > 0 ? '+' : ''}{gains[i]}</span>
            <Slider label={`${frequencyLabel(hz)} Hz`} hideLabel orientation="vertical" min={-12} max={12} step={1} value={gains[i]} valueText={`${gains[i]} decibels`} onChange={(v) => setBand(i, v)} />
            <span className="eq-hz">{frequencyLabel(hz)}</span>
          </div>
        ))}
      </div>
    </div>
  )
}
