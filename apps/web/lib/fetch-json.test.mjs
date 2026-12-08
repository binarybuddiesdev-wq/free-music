import test from 'node:test'
import assert from 'node:assert/strict'
import { fetchJson, HttpError } from './fetch-json.ts'

const withFetch = async (impl, run) => {
  const original = globalThis.fetch
  globalThis.fetch = impl
  try {
    await run()
  } finally {
    globalThis.fetch = original
  }
}

test('fetchJson resolves the parsed body for a 2xx response', async () => {
  await withFetch(async () => new Response(JSON.stringify({ ok: 1 })), async () => {
    assert.deepEqual(await fetchJson('/api/x'), { ok: 1 })
  })
})

test('fetchJson REJECTS on 429/502 even when the body is valid JSON', async () => {
  await withFetch(async () => new Response(JSON.stringify({ lyrics: null }), { status: 502 }), async () => {
    await assert.rejects(fetchJson('/api/lyrics?title=a'), (err) => {
      assert.ok(err instanceof HttpError)
      assert.equal(err.status, 502)
      // The query string (titles, artists) must not leak into error messages
      assert.ok(!err.message.includes('title=a'))
      return true
    })
  })
})
