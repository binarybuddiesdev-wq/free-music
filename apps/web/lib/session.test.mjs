import test from 'node:test'
import assert from 'node:assert/strict'
import { sessionPage } from './session.ts'

test('sessionPage is stable for the same key during a page load', () => {
  const a = sessionPage('section:trending:telugu')
  for (let i = 0; i < 20; i++) assert.equal(sessionPage('section:trending:telugu'), a)
})

test('sessionPage maps the random value into 1..maxPage', () => {
  assert.equal(sessionPage('k-low', 5, () => 0), 1)
  assert.equal(sessionPage('k-high', 5, () => 0.9999), 5)
})

test('different keys are independent', () => {
  assert.equal(sessionPage('k1', 8, () => 0), 1)
  assert.equal(sessionPage('k2', 8, () => 0.5), 5)
})

import { createSessionPages, PAGE_REUSE_MS } from './session.ts'

function memoryStorage(initial = {}) {
  const data = { ...initial }
  return { data, getItem: (k) => data[k] ?? null, setItem: (k, v) => { data[k] = v } }
}

test('a pick is reused after a reload while it is fresh, and renewed once it expires', () => {
  const storage = memoryStorage()
  let t = 1_000
  const first = createSessionPages({ storage, now: () => t })('s', 8, () => 0.5)
  // "Reload": a new instance reads what the previous one stored
  t += 60_000
  assert.equal(createSessionPages({ storage, now: () => t })('s', 8, () => 0.99), first)
  t += PAGE_REUSE_MS
  assert.notEqual(createSessionPages({ storage, now: () => t })('s', 8, () => 0.99), first)
})

test('corrupt or hostile stored picks are ignored', () => {
  for (const raw of ['{oops', '[]', '{"k":{"page":0,"at":1}}', '{"k":{"page":"3","at":1}}', '{"k":null}']) {
    const storage = memoryStorage({ 'ytm-session-pages': raw })
    assert.equal(createSessionPages({ storage, now: () => 5 })('k', 8, () => 0), 1, raw)
  }
})

test('a stored page beyond the requested maximum is re-picked', () => {
  const storage = memoryStorage()
  const pages = createSessionPages({ storage, now: () => 1 })
  assert.equal(pages('k', 8, () => 0.99), 8)
  assert.equal(pages('k', 3, () => 0), 1)
})

test('a storage that throws does not break page selection', () => {
  const storage = { getItem: () => { throw new Error('denied') }, setItem: () => { throw new Error('full') } }
  assert.equal(createSessionPages({ storage })('k', 8, () => 0), 1)
})
