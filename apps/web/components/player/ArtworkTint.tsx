'use client'
import { useEffect } from 'react'
import { usePlayerStore } from '@/stores/player.store'
import { useSettingsStore } from '@/stores/settings.store'
import { dominantColor, readableOnDark, readableOnLight, toRgbString, type Rgb } from '@/lib/color'

const SAMPLE = 24
const MAX_CACHED = 60
const cache = new Map<string, Rgb | null>()

function sampleArtwork(src: string): Promise<Rgb | null> {
  const hit = cache.get(src)
  if (hit !== undefined) return Promise.resolve(hit)
  return new Promise((resolve) => {
    const img = new Image()
    // Anonymous CORS keeps the canvas readable; if the CDN refuses, we just skip tinting
    img.crossOrigin = 'anonymous'
    img.onload = () => {
      let result: Rgb | null = null
      try {
        const canvas = document.createElement('canvas')
        canvas.width = SAMPLE
        canvas.height = SAMPLE
        const ctx = canvas.getContext('2d', { willReadFrequently: true })
        if (ctx) {
          ctx.drawImage(img, 0, 0, SAMPLE, SAMPLE)
          result = dominantColor(ctx.getImageData(0, 0, SAMPLE, SAMPLE).data)
        }
      } catch {
        // Tainted canvas (no CORS headers): fall back to the default accent
      }
      if (cache.size >= MAX_CACHED) cache.delete(cache.keys().next().value as string)
      cache.set(src, result)
      resolve(result)
    }
    img.onerror = () => resolve(null)
    img.src = src
  })
}

/**
 * Sets `--tint` on the root from the current song's artwork, so the progress bar and player accents
 * match the cover. Renders nothing; resets to the brand accent when disabled or unavailable.
 */
export function ArtworkTint() {
  const image = usePlayerStore((s) => s.currentSong?.image)
  const enabled = useSettingsStore((s) => s.dynamicColor)
  const theme = useSettingsStore((s) => s.theme)

  useEffect(() => {
    const root = document.documentElement
    const reset = () => root.style.removeProperty('--tint')
    if (!enabled || !image) {
      reset()
      return
    }
    let cancelled = false
    sampleArtwork(image).then((color) => {
      if (cancelled) return
      if (!color) return reset()
      const isLight = root.dataset.theme === 'light'
      root.style.setProperty('--tint', toRgbString(isLight ? readableOnLight(color) : readableOnDark(color)))
    })
    return () => {
      cancelled = true
    }
  }, [image, enabled, theme])

  return null
}
