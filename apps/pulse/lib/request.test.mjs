import test from 'node:test'
import assert from 'node:assert/strict'
import { clientIp, isCrossSite } from './request.ts'

test('clientIp uses the right-most hop, which our proxy added, not the left-most which the client controls', () => {
  assert.equal(clientIp('6.6.6.6, 10.0.0.1, 203.0.113.9'), '203.0.113.9')
  assert.equal(clientIp('203.0.113.9'), '203.0.113.9')
})

test('clientIp falls back to one shared bucket when there is no header', () => {
  assert.equal(clientIp(null), 'local')
  assert.equal(clientIp(' , '), 'local')
})

test('clientIp bounds the key length', () => {
  assert.equal(clientIp('x'.repeat(500)).length, 64)
})

test('isCrossSite refuses other sites but allows our own pages and direct navigation', () => {
  assert.equal(isCrossSite('cross-site'), true)
  assert.equal(isCrossSite('same-site'), true)
  assert.equal(isCrossSite('same-origin'), false)
  assert.equal(isCrossSite('none'), false)
  assert.equal(isCrossSite(null), false)
})
