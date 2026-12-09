import { test } from 'node:test'
import assert from 'node:assert/strict'
import { sleepFadeLevel } from './sleep-fade.ts'

test('full volume until the fade window starts', () => {
  assert.equal(sleepFadeLevel(null, 0), 1)
  assert.equal(sleepFadeLevel(100_000, 0, 15_000), 1)
  assert.equal(sleepFadeLevel(100_000, 85_000, 15_000), 1)
})

test('ramps down linearly to silence at the end', () => {
  assert.equal(sleepFadeLevel(100_000, 92_500, 15_000), 0.5)
  assert.equal(sleepFadeLevel(100_000, 100_000, 15_000), 0)
  assert.equal(sleepFadeLevel(100_000, 120_000, 15_000), 0)
})

test('invalid timers do not mute playback', () => {
  assert.equal(sleepFadeLevel(0, 5), 1)
  assert.equal(sleepFadeLevel(100, 5, 0), 1)
})
