import { test } from 'node:test'
import assert from 'node:assert/strict'
import { shouldSaveResume, serializeResume, parseResume, resumePositionFor } from './resume-position.ts'

test('saves at most once per interval', () => {
  assert.equal(shouldSaveResume(1000, 3000), false)
  assert.equal(shouldSaveResume(1000, 6000), true)
  assert.equal(shouldSaveResume(0, 10, 5), true)
})

test('round-trips a record', () => {
  const rec = parseResume(serializeResume('abc', 42.5, 99))
  assert.deepEqual(rec, { songId: 'abc', position: 42.5, savedAt: 99 })
})

test('rejects malformed storage content', () => {
  for (const raw of [null, '', 'not json', '[]', 'null', '{}',
    '{"songId":"a","position":-1,"savedAt":1}',
    '{"songId":"","position":5,"savedAt":1}',
    '{"songId":"a","position":"5","savedAt":1}',
    '{"songId":"a","position":5}']) {
    assert.equal(parseResume(raw), null, String(raw))
  }
})

test('only resumes the same song, past the intro and before the end', () => {
  const rec = { songId: 'a', position: 60, savedAt: 1 }
  assert.equal(resumePositionFor(rec, 'a'), 60)
  assert.equal(resumePositionFor(rec, 'b'), 0)
  assert.equal(resumePositionFor(null, 'a'), 0)
  assert.equal(resumePositionFor({ ...rec, position: 2 }, 'a'), 0)
  assert.equal(resumePositionFor(rec, 'a', 62), 0)
  assert.equal(resumePositionFor(rec, 'a', 200), 60)
})
