import { test } from 'node:test'
import assert from 'node:assert/strict'
import { withFallback } from './provider-fallback.ts'

const ok = (name, value) => ({ name, search: async () => value, details: async () => name })
const broken = (msg) => ({ search: async () => { throw new Error(msg) }, details: async () => { throw new Error(msg) } })

test('uses the first provider when it works', async () => {
  const p = withFallback([ok('a', ['x']), ok('b', ['y'])])
  assert.deepEqual(await p.search('q'), ['x'])
})

test('falls through to the next provider when one throws', async () => {
  const p = withFallback([broken('down'), ok('b', ['y'])])
  assert.deepEqual(await p.search('q'), ['y'])
  assert.equal(await p.details(), 'b')
})

test('an empty result is an answer, not a failure', async () => {
  const p = withFallback([ok('a', []), ok('b', ['y'])])
  assert.deepEqual(await p.search('q'), [])
})

test('when every provider throws, the first error surfaces', async () => {
  const p = withFallback([broken('first'), broken('second')])
  await assert.rejects(() => p.search('q'), /first/)
})

test('arguments are forwarded and an empty list is rejected', async () => {
  const seen = []
  const p = withFallback([{ search: async (...args) => { seen.push(args); return [] } }])
  await p.search('a', 2)
  assert.deepEqual(seen, [['a', 2]])
  assert.throws(() => withFallback([]), /at least one/)
})
