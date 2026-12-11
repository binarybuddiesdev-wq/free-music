'use client'
import { useRef, useState } from 'react'

interface Props { value: number; max: number; onSeek: (seconds: number) => void; label?: string }

/** Pointer + keyboard seek slider. Dragging previews locally and commits once on release. */
export function Seekbar({ value, max, onSeek, label = 'Seek' }: Props) {
  const ref = useRef<HTMLDivElement>(null)
  const [drag, setDrag] = useState<number | null>(null)
  const shown = drag ?? value
  const pct = max > 0 ? Math.min(100, Math.max(0, (shown / max) * 100)) : 0

  const at = (clientX: number) => {
    const rect = ref.current?.getBoundingClientRect()
    if (!rect || rect.width === 0) return 0
    return Math.min(1, Math.max(0, (clientX - rect.left) / rect.width)) * max
  }

  return (
    <div
      ref={ref}
      className="seek"
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={Math.round(max)}
      aria-valuenow={Math.round(shown)}
      data-dragging={drag !== null}
      onPointerDown={(e) => { if (max <= 0) return; e.currentTarget.setPointerCapture(e.pointerId); setDrag(at(e.clientX)) }}
      onPointerMove={(e) => { if (drag !== null) setDrag(at(e.clientX)) }}
      onPointerUp={(e) => { if (drag !== null) { onSeek(at(e.clientX)); setDrag(null) } }}
      onPointerCancel={() => setDrag(null)}
      onKeyDown={(e) => {
        if (e.key === 'ArrowRight') { e.preventDefault(); e.stopPropagation(); onSeek(Math.min(max, value + 5)) }
        else if (e.key === 'ArrowLeft') { e.preventDefault(); e.stopPropagation(); onSeek(Math.max(0, value - 5)) }
      }}
    >
      <span className="seek-track"><span className="seek-fill" style={{ width: `${pct}%` }} /></span>
      <span className="seek-thumb" style={{ left: `${pct}%` }} />
    </div>
  )
}
