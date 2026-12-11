'use client'

interface SwitchProps {
  label: string
  description?: string
  checked: boolean
  onChange: (checked: boolean) => void
}

/** A labelled on/off setting row. */
export function Switch({ label, description, checked, onChange }: SwitchProps) {
  return (
    <button type="button" role="switch" aria-checked={checked} className="switch-row" onClick={() => onChange(!checked)}>
      <span className="switch-text">
        <b>{label}</b>
        {description && <i>{description}</i>}
      </span>
      <span className="switch" data-on={checked} aria-hidden="true"><span /></span>
    </button>
  )
}
