'use client'
import { useId } from 'react'

interface SliderProps {
  label: string
  value: number
  min: number
  max: number
  step?: number
  onChange: (value: number) => void
  /** Text shown next to the label, e.g. "6 s". */
  display?: string
  /** Accessible spoken value when the plain number is not enough. */
  valueText?: string
  orientation?: 'horizontal' | 'vertical'
  hideLabel?: boolean
}

/** A native range input with a visible fill, so keyboard, touch and screen-reader behaviour come for free. */
export function Slider({ label, value, min, max, step = 1, onChange, display, valueText, orientation = 'horizontal', hideLabel = false }: SliderProps) {
  const id = useId()
  const fill = ((value - min) / (max - min)) * 100
  return (
    <div className={`slider${orientation === 'vertical' ? ' is-vertical' : ''}`}>
      <label htmlFor={id} className={hideLabel ? 'sr-only' : 'slider-label'}>
        <span>{label}</span>
        {display && !hideLabel && <output htmlFor={id}>{display}</output>}
      </label>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        style={{ '--fill': `${fill}%` } as React.CSSProperties}
        aria-valuetext={valueText ?? display}
        aria-orientation={orientation}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </div>
  )
}
