import test from 'node:test'
import assert from 'node:assert/strict'
import { syncPlan, SEEK_DRIFT_SECONDS, MAX_RATE_NUDGE } from './video-sync-math.ts'

test('in-sync video plays at the audio speed', () => {
  assert.deepEqual(syncPlan(0.01, 1, true), { seek: false, rate: 1 })
  assert.deepEqual(syncPlan(-0.02, 1.5, true), { seek: false, rate: 1.5 })
})

test('a picture ahead of the audio slows down, one behind speeds up', () => {
  assert.ok(syncPlan(0.2, 1, true).rate < 1)
  assert.ok(syncPlan(-0.2, 1, true).rate > 1)
})

test('rate nudges are capped', () => {
  const r = syncPlan(SEEK_DRIFT_SECONDS - 0.01, 1, false).rate
  assert.ok(r >= 1 - MAX_RATE_NUDGE - 1e-9 && r <= 1 + MAX_RATE_NUDGE + 1e-9)
  assert.equal(syncPlan(5, 1, false).rate, 1 - MAX_RATE_NUDGE) // even when seeking is not allowed
})

test('large drift seeks, unless a seek is still landing', () => {
  assert.equal(syncPlan(1, 1, true).seek, true)
  assert.equal(syncPlan(-1, 1, true).seek, true)
  assert.equal(syncPlan(1, 1, false).seek, false)
})
