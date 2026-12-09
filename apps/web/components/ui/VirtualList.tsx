'use client'
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { computeWindow } from '@/lib/virtual-window'

interface VirtualListProps<T> {
  items: readonly T[]
  /** Every row must be exactly this tall (px). */
  itemHeight: number
  getKey: (item: T, index: number) => string
  renderItem: (item: T, index: number) => React.ReactNode
  overscan?: number
}

/**
 * A page-scrolled list that renders only the rows near the viewport (see lib/virtual-window.ts).
 * 100 rows or 100,000 rows cost the same: constant DOM, constant layout work, constant memory.
 * Rows are indexed from the real array, so "index + 1" numbering and queue positions stay correct.
 */
export function VirtualList<T>({ items, itemHeight, getKey, renderItem, overscan = 8 }: VirtualListProps<T>) {
  const ref = useRef<HTMLDivElement>(null)
  const [state, setState] = useState({ scrollTop: 0, viewport: 900 })
  const frame = useRef(0)

  const measure = useCallback(() => {
    const el = ref.current
    if (!el) return
    const top = el.getBoundingClientRect().top
    const viewport = window.innerHeight
    // Only re-render when the rendered range could change (a whole row of movement)
    setState((prev) => (Math.abs(prev.scrollTop - -top) < itemHeight / 2 && prev.viewport === viewport ? prev : { scrollTop: -top, viewport }))
  }, [itemHeight])

  const schedule = useCallback(() => {
    if (frame.current) return
    frame.current = requestAnimationFrame(() => {
      frame.current = 0
      measure()
    })
  }, [measure])

  useLayoutEffect(() => { measure() }, [measure, items.length])
  useEffect(() => {
    window.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', schedule)
    return () => {
      window.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', schedule)
      if (frame.current) cancelAnimationFrame(frame.current)
    }
  }, [schedule])

  const w = computeWindow({ scrollTop: state.scrollTop, viewport: state.viewport, itemHeight, count: items.length, overscan })
  const rows: React.ReactNode[] = []
  for (let i = w.start; i < w.end; i++) {
    const item = items[i]
    rows.push(<div key={getKey(item, i)} role="listitem" style={{ height: itemHeight }}>{renderItem(item, i)}</div>)
  }
  return (
    <div ref={ref} role="list" style={{ paddingTop: w.before, paddingBottom: w.after }}>
      {rows}
    </div>
  )
}
