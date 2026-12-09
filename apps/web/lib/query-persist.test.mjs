import { test } from 'node:test'
import assert from 'node:assert/strict'
import { shouldPersistQuery, wrapPersisted, unwrapPersisted, PERSIST_MAX_AGE_MS } from './query-persist.ts'

test('persists catalogue queries only, and only when successful', () => {
  assert.equal(shouldPersistQuery(['section', 'trending', 'telugu', 1], 'success'), true)
  assert.equal(shouldPersistQuery(['album', '1'], 'success'), true)
  assert.equal(shouldPersistQuery(['section', 'trending'], 'error'), false)
  assert.equal(shouldPersistQuery(['section', 'trending'], 'pending'), false)
  assert.equal(shouldPersistQuery(['lyrics', 'x'], 'success'), false)
  assert.equal(shouldPersistQuery(['search-suggestions', 'a'], 'success'), false)
  assert.equal(shouldPersistQuery([], 'success'), false)
})

test('a stored cache round-trips while fresh', () => {
  const raw = wrapPersisted({ queries: [1] }, 1000)
  assert.deepEqual(unwrapPersisted(raw, 2000), { queries: [1] })
})

test('expired, future-dated, wrong-version and corrupt caches are dropped', () => {
  const raw = wrapPersisted({ queries: [] }, 1000)
  assert.equal(unwrapPersisted(raw, 1000 + PERSIST_MAX_AGE_MS + 1), null)
  assert.equal(unwrapPersisted(wrapPersisted({}, 10_000_000), 1000), null)
  assert.equal(unwrapPersisted(raw.replace('"version":1', '"version":99'), 2000), null)
  assert.equal(unwrapPersisted('{oops', 2000), null)
  assert.equal(unwrapPersisted(null, 2000), null)
  assert.equal(unwrapPersisted('{"version":1,"savedAt":1,"state":5}', 2), null)
})
