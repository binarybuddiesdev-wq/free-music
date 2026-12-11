'use client'
import { useRef, useState } from 'react'

/**
 * Drag-to-reorder for a list of rows using native drag and drop. `onMove(from, to)` is called on drop; keyboard users
 * reorder through the row menu instead, so this only adds a mouse and touch-capable shortcut.
 */
export function useReorder(onMove: (from: number, to: number) => void) {
  const from = useRef<number | null>(null)
  const [over, setOver] = useState<number | null>(null)
  const bind = (index: number) => ({
    draggable: true,
    onDragStart: (e: React.DragEvent) => { from.current = index; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', String(index)) },
    onDragOver: (e: React.DragEvent) => { if (from.current === null) return; e.preventDefault(); e.dataTransfer.dropEffect = 'move'; setOver(index) },
    onDragLeave: () => setOver((o) => (o === index ? null : o)),
    onDrop: (e: React.DragEvent) => {
      e.preventDefault()
      if (from.current !== null && from.current !== index) onMove(from.current, index)
      from.current = null
      setOver(null)
    },
    onDragEnd: () => { from.current = null; setOver(null) },
  })
  return { bind, over }
}
