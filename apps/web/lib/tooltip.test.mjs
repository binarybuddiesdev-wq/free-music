import { test } from 'node:test'
import assert from 'node:assert/strict'
import { tooltipText, splitShortcut, placeTooltip } from './tooltip.ts'

test('data-tip wins, then aria-label, then title', () => {
  assert.equal(tooltipText({ tip: 'Play · Space', ariaLabel: 'x', title: 'y', text: 'Play' }), 'Play · Space')
  assert.equal(tooltipText({ ariaLabel: 'Next', title: 'y', text: '' }), 'Next')
  assert.equal(tooltipText({ title: 'Shuffle', text: '' }), 'Shuffle')
})

test('a control that shows its own text gets no tooltip', () => {
  assert.equal(tooltipText({ ariaLabel: 'Settings', text: 'Settings' }), null)
  assert.equal(tooltipText({ title: 'Delete the playlist', text: 'Delete' }), null)
})

test('icon glyphs of one character still count as icon-only; empty labels give nothing', () => {
  assert.equal(tooltipText({ ariaLabel: 'Search', text: '↵' }), 'Search')
  assert.equal(tooltipText({ ariaLabel: '  ', text: '' }), null)
  assert.equal(tooltipText({}), null)
})

test('shortcut hints split off the label', () => {
  assert.deepEqual(splitShortcut('Next · Shift+N'), { label: 'Next', keys: 'Shift+N' })
  assert.deepEqual(splitShortcut('Volume'), { label: 'Volume', keys: null })
})

test('tooltips sit above the anchor and flip below near the top of the screen', () => {
  const vp = { width: 1000, height: 700 }
  const above = placeTooltip({ x: 400, y: 300, width: 40, height: 40 }, { width: 80, height: 28 }, vp)
  assert.equal(above.side, 'top')
  assert.equal(above.top, 300 - 8 - 28)
  assert.equal(above.left, 400 + 20 - 40)
  const below = placeTooltip({ x: 400, y: 10, width: 40, height: 40 }, { width: 80, height: 28 }, vp)
  assert.equal(below.side, 'bottom')
  assert.equal(below.top, 10 + 40 + 8)
})

test('tooltips stay inside the viewport horizontally', () => {
  const vp = { width: 400, height: 700 }
  assert.equal(placeTooltip({ x: 0, y: 300, width: 20, height: 20 }, { width: 120, height: 28 }, vp).left, 8)
  assert.equal(placeTooltip({ x: 390, y: 300, width: 10, height: 20 }, { width: 120, height: 28 }, vp).left, 400 - 120 - 8)
})
