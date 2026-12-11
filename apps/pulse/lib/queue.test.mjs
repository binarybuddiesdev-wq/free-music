import test from 'node:test'
import assert from 'node:assert/strict'
import { nextIndex, previousAction, appendUnique } from './queue.ts'

const c = (o) => ({ length: 5, index: 2, repeat: 'off', shuffle: false, ...o })

test('nextIndex walks forward and ends', () => {
  assert.equal(nextIndex(c({}), Math.random), 3)
  assert.equal(nextIndex(c({ index: 4 }), Math.random), -1)
  assert.equal(nextIndex(c({ index: 4, repeat: 'all' }), Math.random), 0)
  assert.equal(nextIndex(c({ length: 0 }), Math.random), -1)
})

test('repeat one replays on its own but a manual Next moves on', () => {
  assert.equal(nextIndex(c({ repeat: 'one' }), Math.random), 2)
  assert.equal(nextIndex(c({ repeat: 'one' }), Math.random, true), 3)
})

test('shuffle never returns the current index and covers the rest', () => {
  for (const r of [0, 0.2, 0.5, 0.99]) {
    const i = nextIndex(c({ shuffle: true }), () => r)
    assert.notEqual(i, 2)
    assert.ok(i >= 0 && i < 5)
  }
  assert.equal(nextIndex(c({ shuffle: true, length: 1, index: 0 }), () => 0.5), -1)
})

test('previousAction restarts late in a track, goes back early', () => {
  assert.deepEqual(previousAction(2, 5, 10, 'off'), { type: 'restart' })
  assert.deepEqual(previousAction(2, 5, 1, 'off'), { type: 'go', index: 1 })
  assert.deepEqual(previousAction(0, 5, 1, 'off'), { type: 'restart' })
  assert.deepEqual(previousAction(0, 5, 1, 'all'), { type: 'go', index: 4 })
})

test('appendUnique skips queued and duplicate tracks', () => {
  const q = [{ id: 'a' }, { id: 'b' }]
  assert.deepEqual(appendUnique(q, [{ id: 'b' }, { id: 'c' }, { id: 'c' }]).map((t) => t.id), ['a', 'b', 'c'])
  assert.equal(appendUnique(q, [{ id: 'a' }]), q)
})
