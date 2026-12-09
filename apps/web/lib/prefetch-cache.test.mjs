import { test } from 'node:test'
import assert from 'node:assert/strict'
import { PrefetchSlot } from './prefetch-cache.ts'

function makeSlot() {
  const revoked = []
  let n = 0
  const slot = new PrefetchSlot({ createUrl: () => `blob:${++n}`, revokeUrl: (u) => revoked.push(u) })
  return { slot, revoked }
}

test('take returns the stored url once and hands over ownership', () => {
  const { slot, revoked } = makeSlot()
  slot.put('a', {})
  assert.equal(slot.has('a'), true)
  assert.equal(slot.take('a'), 'blob:1')
  assert.equal(slot.take('a'), null)
  slot.clear()
  assert.deepEqual(revoked, [], 'a taken url belongs to the caller and is not revoked here')
})

test('a different song is not served', () => {
  const { slot } = makeSlot()
  slot.put('a', {})
  assert.equal(slot.take('b'), null)
  assert.equal(slot.has('a'), true)
})

test('replacing or clearing revokes the previous url', () => {
  const { slot, revoked } = makeSlot()
  slot.put('a', {})
  slot.put('b', {})
  assert.deepEqual(revoked, ['blob:1'])
  slot.clear()
  assert.deepEqual(revoked, ['blob:1', 'blob:2'])
  assert.equal(slot.has('b'), false)
})
