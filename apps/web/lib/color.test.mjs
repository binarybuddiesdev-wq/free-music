import { test } from 'node:test'
import assert from 'node:assert/strict'
import { dominantColor, luminance, readableOnDark, readableOnLight, toRgbString } from './color.ts'

const px = (r, g, b, a = 255, times = 1) => Array.from({ length: times }, () => [r, g, b, a]).flat()

test('picks the saturated colour over greys, white and black', () => {
  const data = [...px(128, 128, 128, 255, 50), ...px(255, 255, 255, 255, 50), ...px(0, 0, 0, 255, 50), ...px(200, 20, 20, 255, 5)]
  const c = dominantColor(data)
  assert.ok(c)
  assert.ok(c.r > 190 && c.g < 40 && c.b < 40, JSON.stringify(c))
})

test('returns null for an image with nothing colourful', () => {
  assert.equal(dominantColor([...px(100, 100, 100, 255, 10), ...px(255, 255, 255, 255, 10)]), null)
  assert.equal(dominantColor([]), null)
  assert.equal(dominantColor(px(255, 0, 0, 0, 10)), null, 'transparent pixels are ignored')
})

test('readableOnDark lightens dark colours but leaves light ones alone', () => {
  const dark = { r: 20, g: 0, b: 60 }
  const lifted = readableOnDark(dark)
  assert.ok(luminance(lifted) > luminance(dark))
  const light = { r: 240, g: 200, b: 90 }
  assert.deepEqual(readableOnDark(light), light)
})

test('toRgbString formats with and without alpha', () => {
  assert.equal(toRgbString({ r: 1, g: 2, b: 3 }), 'rgb(1, 2, 3)')
  assert.equal(toRgbString({ r: 1, g: 2, b: 3 }, 0.5), 'rgba(1, 2, 3, 0.5)')
})

test('readableOnLight darkens bright colours but leaves dark ones alone', () => {
  const bright = { r: 250, g: 230, b: 120 }
  assert.ok(luminance(readableOnLight(bright)) < luminance(bright))
  assert.ok(luminance(readableOnLight(bright)) <= 0.3 + 0.05)
  const dark = { r: 120, g: 20, b: 30 }
  assert.deepEqual(readableOnLight(dark), dark)
})
