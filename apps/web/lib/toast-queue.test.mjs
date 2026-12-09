import { test } from 'node:test'
import assert from 'node:assert/strict'
import { pushToast, removeToast, MAX_VISIBLE_TOASTS } from './toast-queue.ts'

test('a new message is appended', () => {
  const r = pushToast([], 'Hello', 1)
  assert.equal(r.deduped, false)
  assert.deepEqual(r.list, [{ id: 1, message: 'Hello', actionLabel: undefined, count: 1 }])
})

test('the same message collapses into the existing toast', () => {
  const first = pushToast([], 'Failed to play', 1)
  const second = pushToast(first.list, 'Failed to play', 2)
  assert.equal(second.deduped, true)
  assert.equal(second.id, 1)
  assert.equal(second.list.length, 1)
  assert.equal(second.list[0].count, 2)
})

test('the same text with a different action is a different toast', () => {
  const a = pushToast([], 'Update', 1, 'Reload')
  const b = pushToast(a.list, 'Update', 2)
  assert.equal(b.deduped, false)
  assert.equal(b.list.length, 2)
})

test('the stack is capped, dropping the oldest', () => {
  let list = []
  for (let i = 1; i <= MAX_VISIBLE_TOASTS + 2; i++) list = pushToast(list, `m${i}`, i).list
  assert.equal(list.length, MAX_VISIBLE_TOASTS)
  assert.equal(list[0].message, 'm3')
})

test('removeToast drops one entry', () => {
  const list = pushToast(pushToast([], 'a', 1).list, 'b', 2).list
  assert.deepEqual(removeToast(list, 1).map((t) => t.id), [2])
})
