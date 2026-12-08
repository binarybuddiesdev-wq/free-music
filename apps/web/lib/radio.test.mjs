import test from 'node:test'
import assert from 'node:assert/strict'
import { buildRadioQueue } from './radio.ts'

test('buildRadioQueue puts the seed first and drops copies of it from the recommendations', () => {
  const seed = { id: 'seed', title: 'Seed' }
  const queue = buildRadioQueue(seed, [{ id: 'seed' }, { id: 'a' }, { id: 'b' }])
  assert.deepEqual(queue.map((s) => s.id), ['seed', 'a', 'b'])
  assert.equal(queue[0], seed)
})

test('buildRadioQueue with no recommendations is just the seed', () => {
  assert.deepEqual(buildRadioQueue({ id: 'x' }, []).map((s) => s.id), ['x'])
})
