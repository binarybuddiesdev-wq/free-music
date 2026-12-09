import { test } from 'node:test'
import assert from 'node:assert/strict'
import { classifySwipe } from './swipe.ts'

test('clear horizontal and vertical swipes are detected', () => {
  assert.equal(classifySwipe({ dx: -120, dy: 10, dt: 200 }), 'left')
  assert.equal(classifySwipe({ dx: 120, dy: -10, dt: 200 }), 'right')
  assert.equal(classifySwipe({ dx: 5, dy: 140, dt: 250 }), 'down')
  assert.equal(classifySwipe({ dx: 5, dy: -140, dt: 250 }), 'up')
})

test('short, slow, diagonal or invalid gestures are ignored', () => {
  assert.equal(classifySwipe({ dx: -30, dy: 0, dt: 100 }), null)
  assert.equal(classifySwipe({ dx: -200, dy: 0, dt: 2000 }), null)
  assert.equal(classifySwipe({ dx: -100, dy: 90, dt: 200 }), null)
  assert.equal(classifySwipe({ dx: NaN, dy: 0, dt: 100 }), null)
  assert.equal(classifySwipe({ dx: -100, dy: 0, dt: -1 }), null)
})

test('thresholds are configurable', () => {
  assert.equal(classifySwipe({ dx: -30, dy: 0, dt: 100 }, { minDistance: 20 }), 'left')
})
