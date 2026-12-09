import { test } from 'node:test'
import assert from 'node:assert/strict'
import { compressorSettings, isValidCompressor, NEUTRAL_COMPRESSOR, NORMALIZE_COMPRESSOR } from './audio-params.ts'

test('off is neutral: no compression and no make-up gain', () => {
  const s = compressorSettings(false)
  assert.equal(s, NEUTRAL_COMPRESSOR)
  assert.equal(s.ratio, 1)
  assert.equal(s.threshold, 0)
  assert.equal(s.makeup, 1)
})

test('on compresses and adds make-up gain', () => {
  const s = compressorSettings(true)
  assert.equal(s, NORMALIZE_COMPRESSOR)
  assert.ok(s.ratio > 1 && s.threshold < 0 && s.makeup > 1)
})

test('both presets stay inside the Web Audio parameter ranges', () => {
  assert.equal(isValidCompressor(NEUTRAL_COMPRESSOR), true)
  assert.equal(isValidCompressor(NORMALIZE_COMPRESSOR), true)
  assert.equal(isValidCompressor({ ...NORMALIZE_COMPRESSOR, ratio: 50 }), false)
  assert.equal(isValidCompressor({ ...NORMALIZE_COMPRESSOR, threshold: 5 }), false)
})
