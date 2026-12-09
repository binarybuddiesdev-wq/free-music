'use client'
import { useEffect } from 'react'

/**
 * Studio interface only: cards tilt in 3D toward the pointer and carry a moving highlight.
 * It writes CSS variables (--rx, --ry, --mx, --my) on the hovered card; all drawing is CSS in studio.css.
 * Mouse only (touch has no hover) and skipped for reduced motion, so it costs nothing elsewhere.
 */
export function StudioFX() {
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    if (!window.matchMedia('(hover: hover)').matches) return
    let raf = 0
    let active: HTMLElement | null = null

    const reset = (el: HTMLElement | null) => {
      if (!el) return
      el.style.removeProperty('--rx')
      el.style.removeProperty('--ry')
      el.style.removeProperty('--mx')
      el.style.removeProperty('--my')
    }
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' || document.documentElement.getAttribute('data-ui') !== 'studio') return
      const target = e.target instanceof Element ? e.target.closest<HTMLElement>('.tcard') : null
      if (target !== active) { reset(active); active = target }
      if (!target) return
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => {
        const r = target.getBoundingClientRect()
        const px = (e.clientX - r.left) / r.width
        const py = (e.clientY - r.top) / r.height
        target.style.setProperty('--ry', `${((px - 0.5) * 14).toFixed(2)}deg`)
        target.style.setProperty('--rx', `${((0.5 - py) * 14).toFixed(2)}deg`)
        target.style.setProperty('--mx', `${(px * 100).toFixed(1)}%`)
        target.style.setProperty('--my', `${(py * 100).toFixed(1)}%`)
      })
    }
    document.addEventListener('pointermove', onMove, { passive: true })
    return () => {
      document.removeEventListener('pointermove', onMove)
      cancelAnimationFrame(raf)
      reset(active)
    }
  }, [])
  return null
}
