import test from 'node:test'
import assert from 'node:assert/strict'
import { sanitizeSettings, resolveQuality, DEFAULT_SETTINGS } from './settings.ts'

test('sanitizeSettings returns defaults for missing or hostile input', () => {
  assert.deepEqual(sanitizeSettings(undefined), DEFAULT_SETTINGS)
  assert.deepEqual(sanitizeSettings('nope'), DEFAULT_SETTINGS)
  assert.deepEqual(sanitizeSettings(null), DEFAULT_SETTINGS)
})

test('sanitizeSettings clamps numbers and rejects wrong types field by field', () => {
  const s = sanitizeSettings({ crossfadeSeconds: 99, speed: 0.1, eqEnabled: 'yes', quality: 'ultra', normalizeVolume: false, eqGains: [50] })
  assert.equal(s.crossfadeSeconds, 12)
  assert.equal(s.speed, 0.5)
  assert.equal(s.eqEnabled, false) // wrong type → default
  assert.equal(s.quality, 'auto')
  assert.equal(s.normalizeVolume, false) // valid value kept
  assert.equal(s.eqGains.length, 10)
  assert.equal(s.eqGains[0], 12)
})

test('sanitizeSettings rounds crossfade to whole seconds and survives NaN', () => {
  assert.equal(sanitizeSettings({ crossfadeSeconds: 3.6 }).crossfadeSeconds, 4)
  assert.equal(sanitizeSettings({ crossfadeSeconds: NaN }).crossfadeSeconds, 0)
})

test('resolveQuality honours explicit choices and downgrades auto on slow or data-saver connections', () => {
  assert.equal(resolveQuality('high', { saveData: true }), 'high')
  assert.equal(resolveQuality('low', undefined), 'low')
  assert.equal(resolveQuality('auto', undefined), 'high')
  assert.equal(resolveQuality('auto', { saveData: true }), 'low')
  assert.equal(resolveQuality('auto', { effectiveType: '3g' }), 'low')
  assert.equal(resolveQuality('auto', { effectiveType: '4g' }), 'high')
})
