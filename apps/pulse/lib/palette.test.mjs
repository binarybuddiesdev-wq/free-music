import test from 'node:test'
import assert from 'node:assert/strict'
import { dominantColor, rgbToHsl, tuneForDark } from './palette.ts'

const px = (r, g, b, a = 255, n = 1) => Array.from({ length: n }, () => [r, g, b, a]).flat()

test('a vivid colour beats a larger area of grey', () => {
  const data = [...px(128, 128, 128, 255, 50), ...px(220, 30, 40, 255, 20)]
  const c = dominantColor(data)
  assert.ok(c.r > 180 && c.g < 80)
})

test('unusable images give null', () => {
  assert.equal(dominantColor([]), null)
  assert.equal(dominantColor(px(255, 0, 0, 0, 10)), null)
})

test('near-black and near-white do not win over a mid colour', () => {
  const c = dominantColor([...px(0, 0, 0, 255, 40), ...px(255, 255, 255, 255, 40), ...px(40, 120, 220, 255, 10)])
  assert.ok(c.b > 150)
})

test('tuning keeps colours readable on dark', () => {
  for (const c of [{ r: 250, g: 250, b: 250 }, { r: 3, g: 3, b: 3 }, { r: 255, g: 0, b: 0 }]) {
    const { l, s } = rgbToHsl(tuneForDark(c))
    assert.ok(l > 0.28 && l < 0.6, `lightness ${l}`)
    assert.ok(s >= 0.3)
  }
})
