import { test } from 'node:test'
import assert from 'node:assert/strict'
import { computeWindow } from './virtual-window.ts'

test('an empty list renders nothing', () => {
  assert.deepEqual(computeWindow({ scrollTop: 0, viewport: 800, itemHeight: 56, count: 0 }), { start: 0, end: 0, before: 0, after: 0, total: 0 })
})

test('a short list is rendered whole', () => {
  const w = computeWindow({ scrollTop: 0, viewport: 800, itemHeight: 56, count: 5 })
  assert.equal(w.start, 0)
  assert.equal(w.end, 5)
  assert.equal(w.before, 0)
  assert.equal(w.after, 0)
})

test('a huge list renders a constant number of rows wherever you scroll', () => {
  const count = 100_000_000
  for (const scrollTop of [0, 5_000, 56 * 50_000_000, 56 * count - 800]) {
    const w = computeWindow({ scrollTop, viewport: 800, itemHeight: 56, count, overscan: 6 })
    assert.ok(w.end - w.start <= 14 + 12 + 1, `rendered ${w.end - w.start} rows at ${scrollTop}`)
    assert.equal(w.before + (w.end - w.start) * 56 + w.after, w.total)
  }
})

test('overscan adds rows above and below, clamped to the list', () => {
  const w = computeWindow({ scrollTop: 56 * 100, viewport: 560, itemHeight: 56, count: 1000, overscan: 4 })
  assert.equal(w.start, 96)
  assert.equal(w.end, 114)
  const top = computeWindow({ scrollTop: 0, viewport: 560, itemHeight: 56, count: 1000, overscan: 4 })
  assert.equal(top.start, 0)
})

test('while the list is still below the fold only the first rows render', () => {
  const w = computeWindow({ scrollTop: -2000, viewport: 800, itemHeight: 56, count: 500, overscan: 3 })
  assert.equal(w.start, 0)
  assert.ok(w.end >= 1 && w.end <= 3 + 1)
})

test('after scrolling past the list the last row is still rendered', () => {
  const w = computeWindow({ scrollTop: 56 * 500 + 5000, viewport: 800, itemHeight: 56, count: 500, overscan: 2 })
  assert.ok(w.end === 500 && w.start < 500)
})
