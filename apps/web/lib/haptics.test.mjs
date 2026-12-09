import { test } from 'node:test'
import assert from 'node:assert/strict'
import { haptic } from './haptics.ts'

test('vibrates with a short pattern per kind', () => {
  const calls = []
  const vibrate = (p) => { calls.push(p); return true }
  assert.equal(haptic('light', { vibrate }), true)
  assert.equal(haptic('success', { vibrate }), true)
  assert.deepEqual(calls, [8, [10, 40, 10]])
})

test('does nothing without support or with reduced motion', () => {
  assert.equal(haptic('light', {}), false)
  let called = false
  assert.equal(haptic('light', { vibrate: () => { called = true; return true }, prefersReducedMotion: true }), false)
  assert.equal(called, false)
})

test('a throwing vibrate is swallowed', () => {
  assert.equal(haptic('medium', { vibrate: () => { throw new Error('blocked') } }), false)
})
