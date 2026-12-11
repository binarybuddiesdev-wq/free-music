'use client'
import { useEffect } from 'react'
import { dominantColor, toCss, tuneForDark } from '@/lib/palette'

const SIZE = 24
const cache = new Map<string, string>()

/**
 * Sets `--tint` (as "r g b") on `target` from the cover's dominant colour. Without a result (disabled, failed load, or
 * an image the browser will not let us read) the variable is removed so CSS falls back to the brand colours.
 */
export function useArtworkTint(target: React.RefObject<HTMLElement | null>, src: string | undefined, enabled: boolean, mounted: boolean): void {
  useEffect(() => {
    const el = target.current
    if (!el) return
    const clear = () => el.style.removeProperty('--tint')
    if (!enabled || !src) { clear(); return }
    const cached = cache.get(src)
    if (cached) { el.style.setProperty('--tint', cached); return }
    let cancelled = false
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.referrerPolicy = 'no-referrer'
    img.onload = () => {
      if (cancelled) return
      try {
        const canvas = document.createElement('canvas')
        canvas.width = canvas.height = SIZE
        const ctx = canvas.getContext('2d', { willReadFrequently: true })
        if (!ctx) { clear(); return }
        ctx.drawImage(img, 0, 0, SIZE, SIZE)
        const found = dominantColor(ctx.getImageData(0, 0, SIZE, SIZE).data)
        if (!found) { clear(); return }
        const css = toCss(tuneForDark(found))
        if (cache.size > 200) cache.clear()
        cache.set(src, css)
        el.style.setProperty('--tint', css)
      } catch {
        clear() // a cross-origin image without CORS headers taints the canvas; the default colours are fine
      }
    }
    img.onerror = clear
    img.src = src
    return () => { cancelled = true }
  }, [target, src, enabled, mounted])
}
