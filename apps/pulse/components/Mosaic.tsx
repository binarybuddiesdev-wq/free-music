import { Cover } from './Cover'
import type { Track } from '@/lib/types'

/** Up to four covers in a grid: the artwork of a playlist. */
export function Mosaic({ tracks, className }: { tracks: Track[]; className?: string }) {
  const covers = Array.from(new Set(tracks.map((t) => t.cover).filter(Boolean))).slice(0, 4)
  const shown = covers.length >= 4 ? covers : covers.slice(0, 1)
  return (
    <div className={className ?? 'mosaic'} style={shown.length === 1 ? { gridTemplate: '1fr / 1fr' } : undefined}>
      {shown.length === 0 ? <Cover src="" /> : shown.map((src) => <Cover key={src} src={src} />)}
    </div>
  )
}
