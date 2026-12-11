'use client'
import { useEffect, useId, useRef, useState } from 'react'

interface PopoverProps {
  trigger: (props: { open: boolean; toggle: () => void; id: string }) => React.ReactNode
  /** A function receives `close`, for panels whose actions should dismiss them. */
  children: React.ReactNode | ((close: () => void) => React.ReactNode)
  label: string
  align?: 'start' | 'end'
  /** `up` opens above the trigger (for controls at the bottom of the screen). */
  direction?: 'up' | 'down'
}

/** A small anchored panel: closes on outside press, Escape, or when focus leaves; Escape returns focus to the trigger. */
export function Popover({ trigger, children, label, align = 'end', direction = 'down' }: PopoverProps) {
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const id = useId()

  useEffect(() => {
    if (!open) return
    const onPointer = (e: PointerEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(false) }
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      e.stopPropagation()
      setOpen(false)
      root.current?.querySelector<HTMLElement>('[aria-haspopup]')?.focus()
    }
    document.addEventListener('pointerdown', onPointer)
    document.addEventListener('keydown', onKey, true)
    return () => { document.removeEventListener('pointerdown', onPointer); document.removeEventListener('keydown', onKey, true) }
  }, [open])

  return (
    <div className="popover" ref={root}>
      {trigger({ open, toggle: () => setOpen((o) => !o), id })}
      {open && (
        <div id={id} role="dialog" aria-label={label} className={`popover-panel is-${align} is-${direction}`}>
          {typeof children === 'function' ? children(() => setOpen(false)) : children}
        </div>
      )}
    </div>
  )
}
