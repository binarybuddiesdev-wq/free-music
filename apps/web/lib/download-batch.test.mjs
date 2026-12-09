import { test } from 'node:test'
import assert from 'node:assert/strict'
import { downloadBatch, describeBatch } from './download-batch.ts'

const songs = (...ids) => ids.map((id) => ({ id }))

test('downloads new songs, skips saved ones and counts failures without stopping', async () => {
  const saved = new Set(['b'])
  const got = []
  const result = await downloadBatch(songs('a', 'b', 'c', 'd'), {
    isDownloaded: async (id) => saved.has(id),
    download: async (s) => { if (s.id === 'c') throw new Error('boom'); got.push(s.id) },
  })
  assert.deepEqual(got.sort(), ['a', 'd'])
  assert.deepEqual(result, { done: 4, total: 4, failed: 1, skipped: 1 })
})

test('duplicate songs are downloaded once', async () => {
  let calls = 0
  const result = await downloadBatch(songs('a', 'a', 'a'), { isDownloaded: async () => false, download: async () => { calls++ } })
  assert.equal(calls, 1)
  assert.equal(result.total, 1)
})

test('never runs more downloads at once than the concurrency limit', async () => {
  let active = 0
  let peak = 0
  await downloadBatch(songs('1', '2', '3', '4', '5', '6', '7'), {
    concurrency: 2,
    isDownloaded: async () => false,
    download: async () => { active++; peak = Math.max(peak, active); await new Promise((r) => setTimeout(r, 5)); active-- },
  })
  assert.equal(peak, 2)
})

test('reports progress after each song and stops when aborted', async () => {
  const seen = []
  const controller = new AbortController()
  await downloadBatch(songs('a', 'b', 'c', 'd'), {
    concurrency: 1,
    signal: controller.signal,
    isDownloaded: async () => false,
    download: async (s) => { if (s.id === 'b') controller.abort() },
    onProgress: (p) => seen.push(p.done),
  })
  assert.deepEqual(seen, [1, 2], 'no song starts after the abort')
})

test('describeBatch summarises the outcome', () => {
  assert.equal(describeBatch({ done: 4, total: 4, failed: 1, skipped: 1 }), '2 downloaded, 1 already saved, 1 failed (4/4)')
  assert.equal(describeBatch({ done: 2, total: 2, failed: 0, skipped: 0 }), '2 downloaded (2/2)')
})
