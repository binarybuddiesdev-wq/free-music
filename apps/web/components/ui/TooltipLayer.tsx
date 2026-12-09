'use client'
import { useEffect, useRef, useState } from 'react'
import { placeTooltip, splitShortcut, tooltipText } from '@/lib/tooltip'

const SHOW_DELAY = 450
/** After one tooltip, the next appears at once while the pointer keeps moving between controls. */
const WARM_WINDOW = 350
const TIP_ID = 'app-tooltip'
const SELECTOR = '[data-tip], button[aria-label], a[aria-label], [role="button"][aria-label], [role="slider"][aria-label], label[aria-label], button[title], a[title], [role="button"][title]'

interface Shown { text: string; left: number; top: number; side: 'top' | 'bottom' }

/**
 * One tooltip for the whole app. It reads `data-tip`, or the `aria-label` / `title` of icon-only
 * controls, so every button gets a consistent, styled, delayed tooltip with no per-component code.
 * Mouse hover and keyboard focus both show it; scroll, press and Escape hide it. The native title is
 * held back while ours is showing so the two never stack.
 */
export function TooltipLayer() {
  const [shown, setShown] = useState<Shown | null>(null)
  const tipRef = useRef<HTMLDivElement>(null)
  const pending = useRef<{ el: Element; text: string } | null>(null)

  useEffect(() => {
    let timer = 0
    let current: HTMLElement | null = null
    let heldTitle: string | null = null
    let lastHidden = 0
    // A tooltip on focus is for keyboard users; a dialog that focuses its first button must not pop one
    let keyboard = false

    const textFor = (el: HTMLElement) => tooltipText({
      tip: el.getAttribute('data-tip'),
      ariaLabel: el.getAttribute('aria-label'),
      title: el.getAttribute('title') ?? el.dataset.ttTitle ?? null,
      text: el.textContent,
    })

    const hide = () => {
      window.clearTimeout(timer)
      pending.current = null
      if (current) {
        current.removeAttribute('aria-describedby')
        if (heldTitle !== null) current.setAttribute('title', heldTitle)
        current = null
        heldTitle = null
        lastHidden = performance.now()
      }
      setShown(null)
    }

    const show = (el: HTMLElement, text: string) => {
      hide()
      current = el
      if (el.hasAttribute('title')) { heldTitle = el.getAttribute('title'); el.removeAttribute('title') }
      el.setAttribute('aria-describedby', TIP_ID)
      pending.current = { el, text }
      // Render off-screen first, measure, then place (done in the layout effect below)
      setShown({ text, left: -9999, top: -9999, side: 'top' })
    }

    const arm = (el: HTMLElement, instant: boolean) => {
      const text = textFor(el)
      if (!text) return
      if (current === el) return
      window.clearTimeout(timer)
      const warm = performance.now() - lastHidden < WARM_WINDOW
      if (instant || warm) show(el, text)
      else timer = window.setTimeout(() => show(el, text), SHOW_DELAY)
    }

    const onOver = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return
      const el = e.target instanceof Element ? e.target.closest<HTMLElement>(SELECTOR) : null
      if (!el) { if (current || timer) hide(); return }
      if (el.hasAttribute('disabled') && !el.hasAttribute('data-tip')) return
      arm(el, false)
    }
    const onOut = (e: PointerEvent) => {
      const el = e.target instanceof Element ? e.target.closest<HTMLElement>(SELECTOR) : null
      if (el && !(e.relatedTarget instanceof Node && el.contains(e.relatedTarget))) hide()
    }
    const onFocus = (e: FocusEvent) => {
      const t = e.target
      if (!(t instanceof HTMLElement) || !t.matches(SELECTOR)) return
      // Only keyboard focus: a click focuses too, and the pointer path already handled hover
      if (!keyboard || !t.matches(':focus-visible')) return
      arm(t, true)
    }
    const onKey = (e: KeyboardEvent) => { keyboard = true; if (e.key === 'Escape') hide() }
    const onPointer = () => { keyboard = false; hide() }

    document.addEventListener('pointerover', onOver, { passive: true })
    document.addEventListener('pointerout', onOut, { passive: true })
    document.addEventListener('pointerdown', onPointer, { passive: true })
    document.addEventListener('focusin', onFocus)
    document.addEventListener('focusout', hide)
    document.addEventListener('keydown', onKey)
    window.addEventListener('scroll', hide, { passive: true, capture: true })
    window.addEventListener('blur', hide)
    return () => {
      hide()
      document.removeEventListener('pointerover', onOver)
      document.removeEventListener('pointerout', onOut)
      document.removeEventListener('pointerdown', onPointer)
      document.removeEventListener('focusin', onFocus)
      document.removeEventListener('focusout', hide)
      document.removeEventListener('keydown', onKey)
      window.removeEventListener('scroll', hide, true)
      window.removeEventListener('blur', hide)
    }
  }, [])

  // Place after the tooltip has been laid out, so we know its real size
  useEffect(() => {
    const p = pending.current
    const tip = tipRef.current
    if (!shown || !p || !tip || shown.left !== -9999) return
    const r = p.el.getBoundingClientRect()
    const placed = placeTooltip({ x: r.left, y: r.top, width: r.width, height: r.height }, { width: tip.offsetWidth, height: tip.offsetHeight }, { width: window.innerWidth, height: window.innerHeight })
    setShown({ text: shown.text, ...placed })
  }, [shown])

  if (!shown) return null
  const { label, keys } = splitShortcut(shown.text)
  return (
    <div
      ref={tipRef}
      id={TIP_ID}
      role="tooltip"
      className="app-tip"
      data-side={shown.side}
      data-ready={shown.left !== -9999 ? 'true' : 'false'}
      style={{ left: shown.left, top: shown.top }}
    >
      <span>{label}</span>
      {keys && <kbd>{keys}</kbd>}
    </div>
  )
}
