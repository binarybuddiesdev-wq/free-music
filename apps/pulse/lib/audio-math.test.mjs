import test from 'node:test'
import assert from 'node:assert/strict'
import { equalPowerCurves, effectiveFadeSeconds, shouldStartCrossfade, normalizationGain } from './audio-math.ts'
import { normalizeGains, matchingPreset, EQ_PRESETS, clampGain } from './equalizer.ts'
import { startSleepTimer, sleepRemainingMs, formatCountdown } from './sleep.ts'

test('equal-power curves keep combined power constant and run 0→1 / 1→0', () => {
  const { fadeIn, fadeOut } = equalPowerCurves(32)
  assert.equal(fadeIn[0], 0)
  assert.ok(Math.abs(fadeIn[31] - 1) < 1e-6)
  assert.ok(Math.abs(fadeOut[0] - 1) < 1e-6)
  assert.ok(Math.abs(fadeOut[31]) < 1e-6)
  for (let i = 0; i < 32; i++) assert.ok(Math.abs(fadeIn[i] ** 2 + fadeOut[i] ** 2 - 1) < 1e-5)
})

test('effectiveFadeSeconds caps by the 12s ceiling and a third of the track', () => {
  assert.equal(effectiveFadeSeconds(0, 200), 0)
  assert.equal(effectiveFadeSeconds(-3, 200), 0)
  assert.equal(effectiveFadeSeconds(NaN, 200), 0)
  assert.equal(effectiveFadeSeconds(30, 600), 12)
  assert.equal(effectiveFadeSeconds(10, 15), 5)
  assert.equal(effectiveFadeSeconds(6, 0), 6) // unknown duration: take the request
})

const base = { currentTime: 0, duration: 200, fadeSeconds: 6, playbackRate: 1, hasNext: true, endsNormally: false }

test('crossfade starts only inside the fade window', () => {
  assert.equal(shouldStartCrossfade({ ...base, currentTime: 100 }), false)
  assert.equal(shouldStartCrossfade({ ...base, currentTime: 193.9 }), false)
  assert.equal(shouldStartCrossfade({ ...base, currentTime: 194 }), true)
})

test('crossfade never starts when off, without a next track, or when the track must end normally', () => {
  const late = { ...base, currentTime: 199 }
  assert.equal(shouldStartCrossfade({ ...late, fadeSeconds: 0 }), false)
  assert.equal(shouldStartCrossfade({ ...late, hasNext: false }), false)
  assert.equal(shouldStartCrossfade({ ...late, endsNormally: true }), false)
  assert.equal(shouldStartCrossfade({ ...late, duration: Infinity }), false)
})

test('a faster playback speed starts the fade earlier in track time', () => {
  assert.equal(shouldStartCrossfade({ ...base, currentTime: 188, playbackRate: 1 }), false)
  assert.equal(shouldStartCrossfade({ ...base, currentTime: 188, playbackRate: 2 }), true)
})

test('normalizationGain only turns loud tracks down and never below a floor', () => {
  assert.equal(normalizationGain(null), 1)
  assert.equal(normalizationGain(-4), 1)
  assert.equal(normalizationGain(0), 1)
  assert.ok(Math.abs(normalizationGain(6) - 0.501) < 0.01)
  assert.equal(normalizationGain(40), 0.25)
})

test('normalizeGains always yields ten clamped finite numbers', () => {
  assert.deepEqual(normalizeGains(undefined), new Array(10).fill(0))
  const g = normalizeGains([99, -99, 'x', 3])
  assert.equal(g.length, 10)
  assert.deepEqual(g.slice(0, 4), [12, -12, 0, 3])
  assert.equal(clampGain(Infinity), 0)
})

test('matchingPreset recognises presets and reports custom curves as null', () => {
  assert.equal(matchingPreset(EQ_PRESETS.Rock), 'Rock')
  assert.equal(matchingPreset([1, 0, 0, 0, 0, 0, 0, 0, 0, 0]), null)
})

test('sleep timer counts down and formats', () => {
  const t = startSleepTimer(30, 1000)
  assert.equal(sleepRemainingMs(t, 1000), 30 * 60_000)
  assert.equal(sleepRemainingMs(t, 1000 + 31 * 60_000), 0)
  assert.equal(sleepRemainingMs({ mode: 'track' }, 0), null)
  assert.equal(sleepRemainingMs(null, 0), null)
  assert.equal(formatCountdown(125_000), '2:05')
  assert.equal(formatCountdown(3_725_000), '1:02:05')
  assert.equal(formatCountdown(0), '0:00')
})
