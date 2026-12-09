import { test } from 'node:test'
import assert from 'node:assert/strict'
import { decidePlaybackError, MEDIA_ERR_NETWORK } from './playback-recovery.ts'

test('offline errors wait for the connection instead of skipping', () => {
  assert.equal(decidePlaybackError({ online: false, code: MEDIA_ERR_NETWORK, retries: 0 }), 'wait-online')
  assert.equal(decidePlaybackError({ online: false, code: 4, retries: 5 }), 'wait-online')
})

test('a network error is retried once, then the track is skipped', () => {
  assert.equal(decidePlaybackError({ online: true, code: MEDIA_ERR_NETWORK, retries: 0 }), 'retry')
  assert.equal(decidePlaybackError({ online: true, code: MEDIA_ERR_NETWORK, retries: 1 }), 'skip')
  assert.equal(decidePlaybackError({ online: true, code: MEDIA_ERR_NETWORK, retries: 2, maxRetries: 3 }), 'retry')
})

test('decode and unsupported-source errors skip immediately', () => {
  assert.equal(decidePlaybackError({ online: true, code: 3, retries: 0 }), 'skip')
  assert.equal(decidePlaybackError({ online: true, code: 4, retries: 0 }), 'skip')
  assert.equal(decidePlaybackError({ online: true, code: 0, retries: 0 }), 'skip')
})
