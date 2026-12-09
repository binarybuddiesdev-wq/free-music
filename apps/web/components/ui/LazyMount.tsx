'use client'
import { useEffect, useRef, useState, type ReactNode } from 'react'

interface LazyMountProps {
  children: ReactNode
  /** Space reserved until the content mounts, so the page does not jump */
  minHeight?: number
  /** Start loading this far before the block scrolls into view */
  rootMargin?: string
}

/**
 * Mounts its children (and therefore their data fetches) only once the block is near the viewport.
 * Stays mounted afterwards. Without IntersectionObserver it mounts immediately.
 */
export function LazyMount({ children, minHeight = 260, rootMargin = '600px 0px' }: LazyMountProps) {
  const ref = useRef<HTMLDivElement>(null)
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    if (visible) return
    const el = ref.current
    if (!el || typeof IntersectionObserver === 'undefined') {
      setVisible(true)
      return
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisible(true)
          observer.disconnect()
        }
      },
      { rootMargin }
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [visible, rootMargin])

  return (
    <div ref={ref} style={visible ? undefined : { minHeight }}>
      {visible ? children : null}
    </div>
  )
}
