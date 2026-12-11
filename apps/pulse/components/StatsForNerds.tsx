'use client'
import { usePlayer } from '@/stores/player'
import { useSettings } from '@/stores/settings'

/** Technical details of the stream being played, shown when "Stats for nerds" is on. */
export function StatsForNerds() {
  const enabled = useSettings((s) => s.statsForNerds)
  const info = usePlayer((s) => s.info)
  const speed = useSettings((s) => s.speed)
  if (!enabled) return null
  const rows: [string, string][] = info
    ? [
        ['Codec', info.codec],
        ['Bitrate', `${info.bitrate} kbps`],
        ['Sample rate', info.sampleRate ? `${(info.sampleRate / 1000).toFixed(1)} kHz` : '—'],
        ['Channels', info.channels ? String(info.channels) : '—'],
        ['Loudness', info.loudnessDb !== null ? `${info.loudnessDb > 0 ? '+' : ''}${info.loudnessDb.toFixed(1)} dB` : '—'],
        ['Stream', info.quality === 'low' ? 'Data saver' : 'High'],
        ['Speed', `${speed}×`],
      ]
    : []
  return (
    <dl className="nerds" aria-label="Stats for nerds">
      {rows.length === 0 ? <div><dt>Loading…</dt></div> : rows.map(([k, v]) => (<div key={k}><dt>{k}</dt><dd>{v}</dd></div>))}
    </dl>
  )
}
