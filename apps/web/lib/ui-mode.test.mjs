import { test } from 'node:test'
import assert from 'node:assert/strict'
import { normalizeUiMode, uiModeFromSettingsJson, DEFAULT_UI_MODE } from './ui-mode.ts'

test('known modes pass through, everything else becomes the default', () => {
  assert.equal(normalizeUiMode('legacy'), 'legacy')
  assert.equal(normalizeUiMode('modern'), 'modern')
  assert.equal(normalizeUiMode('studio'), 'studio')
  assert.equal(normalizeUiMode('marquee'), 'marquee')
  assert.equal(normalizeUiMode('aria'), 'aria')
  for (const bad of [undefined, null, '', 'Modern', 'classic', 3, {}]) assert.equal(normalizeUiMode(bad), DEFAULT_UI_MODE)
})

test('reads the persisted choice from the settings JSON', () => {
  assert.equal(uiModeFromSettingsJson('{"state":{"uiMode":"legacy"},"version":0}'), 'legacy')
  assert.equal(uiModeFromSettingsJson('{"state":{"uiMode":"modern"}}'), 'modern')
})

test('missing, older or corrupt settings give the default', () => {
  assert.equal(uiModeFromSettingsJson(null), DEFAULT_UI_MODE)
  assert.equal(uiModeFromSettingsJson('{"state":{"theme":"dark"}}'), DEFAULT_UI_MODE)
  assert.equal(uiModeFromSettingsJson('{oops'), DEFAULT_UI_MODE)
  assert.equal(uiModeFromSettingsJson('null'), DEFAULT_UI_MODE)
  assert.equal(uiModeFromSettingsJson('{"state":5}'), DEFAULT_UI_MODE)
})
