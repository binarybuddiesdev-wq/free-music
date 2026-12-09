'use client'
import { useEffect, useRef } from 'react'
import { getAudioAnalyser } from '@/components/AudioManager'

interface VisualizerCanvasProps {
  isPlaying: boolean
  barCount?: number
  height?: number
}

const CANVAS_WIDTH = 360
const BAR_GAP = 3
const IDLE_BAR_HEIGHT = 2
/** Below this distance from its target a bar counts as settled. */
const SETTLED_EPSILON = 0.5
const EASING = 0.25

export function VisualizerCanvas({ isPlaying, barCount = 32, height = 48 }: VisualizerCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  // Survives play/pause re-runs of the effect so bars ease down to the idle line instead of snapping
  const smoothedRef = useRef<number[]>([])

  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return

    const width = canvas.width
    const h = canvas.height
    const barWidth = Math.max(2, (width - (barCount - 1) * BAR_GAP) / barCount)
    if (smoothedRef.current.length !== barCount) smoothedRef.current = new Array<number>(barCount).fill(IDLE_BAR_HEIGHT)
    const smoothed = smoothedRef.current
    let freqData: Uint8Array<ArrayBuffer> | null = null
    let frameId: number | null = null

    // One gradient for the whole canvas instead of one per bar per frame
    const gradient = ctx.createLinearGradient(0, 0, 0, h)
    // Canvas can't resolve var(): read the theme accent once per effect run
    const accent = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#ff0000'
    gradient.addColorStop(0, accent)
    gradient.addColorStop(1, accent)

    const targetFor = (i: number, time: number): number => {
      if (!isPlaying) return IDLE_BAR_HEIGHT
      if (freqData && freqData.length > 0) {
        // Sample the frequency bins along a log-ish spectrum
        const bin = Math.min(freqData.length - 1, Math.floor(Math.pow(i / barCount, 1.2) * (freqData.length * 0.75)))
        return Math.max(3, ((freqData[bin] || 0) / 255) * (h - 4))
      }
      // Simulated harmonic rhythm when no analyser is available
      const combined = (Math.sin(time * 0.004 + i * 0.35) + Math.cos(time * 0.007 + i * 0.2) + 2) / 4
      return Math.max(3, combined * (h - 6))
    }

    const render = (time: number) => {
      const analyser = isPlaying ? getAudioAnalyser() : null
      if (analyser) {
        if (!freqData || freqData.length !== analyser.frequencyBinCount) {
          freqData = new Uint8Array(analyser.frequencyBinCount)
        }
        analyser.getByteFrequencyData(freqData)
      } else {
        freqData = null
      }

      ctx.clearRect(0, 0, width, h)
      ctx.fillStyle = gradient
      let settled = true
      for (let i = 0; i < barCount; i++) {
        const target = targetFor(i, time)
        smoothed[i] += (target - smoothed[i]) * EASING
        if (Math.abs(target - smoothed[i]) > SETTLED_EPSILON) settled = false

        const x = i * (barWidth + BAR_GAP)
        ctx.beginPath()
        if (ctx.roundRect) ctx.roundRect(x, h - smoothed[i], barWidth, smoothed[i], [2, 2, 0, 0])
        else ctx.rect(x, h - smoothed[i], barWidth, smoothed[i])
        ctx.fill()
      }

      // Paused and fully eased down to the idle line: nothing changes any more, so stop drawing
      // frames (zero CPU while paused). Effect re-runs when playback resumes.
      frameId = !isPlaying && settled ? null : requestAnimationFrame(render)
    }

    frameId = requestAnimationFrame(render)
    return () => {
      if (frameId !== null) cancelAnimationFrame(frameId)
    }
  }, [isPlaying, barCount, height])

  return (
    <div style={{ width: '100%', height, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <canvas
        ref={canvasRef}
        width={CANVAS_WIDTH}
        height={height}
        aria-hidden
        style={{ width: '100%', maxWidth: CANVAS_WIDTH, height, display: 'block' }}
      />
    </div>
  )
}
